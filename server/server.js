import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClaude } from './claude.js';
import { createGemini } from '../public/js/gemini.js';
import { availableVoices, synthesize } from './tts.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const MAX_BODY = 16 * 1024;
const HEADERS = {
  'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff',
  'cache-control': 'no-store',
};

const json = (res, status, body) => {
  res.writeHead(status, { ...HEADERS, 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('İstek çok büyük'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Geçersiz JSON'), { status: 400 }); }
}

function parseChat(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 1000) throw Object.assign(new Error('Metin 1-1000 karakter olmalı'), { status: 400 });
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => (m?.role === 'user' || m?.role === 'model') && typeof m.text === 'string' && m.text)
    .slice(-10)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 1000) }));
  return { text, history, lang: body.lang === 'en' ? 'en' : 'tr' };
}

export function createApp({ brains = {}, defaultBrain = Object.keys(brains)[0] ?? 'offline', tts = synthesize, voices = availableVoices() } = {}) {
  return createServer(async (req, res) => {
    try {
      const { hostname } = new URL(`http://${req.headers.host}`);
      if (hostname !== 'localhost' && hostname !== '127.0.0.1') return json(res, 403, { error: 'Yasak adres' });
      const { pathname } = new URL(req.url, 'http://localhost');

      if (pathname === '/api/status' && req.method === 'GET') return json(res, 200, { brains: Object.entries(brains).map(([id, { label }]) => ({ id, label })), default: defaultBrain, voices });

      if (pathname === '/api/chat' && req.method === 'POST') {
        if (req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, { error: 'Yasak kaynak' });
        const body = await readBody(req);
        const input = parseChat(body);
        const id = body.brain ?? defaultBrain;
        if (!Object.hasOwn(brains, id)) return json(res, 503, { error: 'Yapay zekâ ayarlı değil' });
        try { return json(res, 200, await brains[id].plan(input)); }
        catch (error) {
          console.error('Yapay zekâ hatası:', error.message);
          return json(res, 502, { error: error.message });
        }
      }

      if (pathname === '/api/tts' && req.method === 'POST') {
        if (req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, { error: 'Yasak kaynak' });
        const body = await readBody(req);
        const { text } = parseChat(body);
        const { voice = 'yelda', rate = 22050 } = body;
        if (rate !== 4000 && rate !== 22050) return json(res, 400, { error: 'Geçersiz örnekleme hızı' });
        if (!voices.includes(voice)) return json(res, 501, { error: 'Bu ses kurulu değil' });
        let wav;
        try { wav = await tts(text, { voice, rate }); }
        catch (error) { return json(res, 502, { error: error.message }); }
        res.writeHead(200, { ...HEADERS, 'content-type': 'audio/wav' });
        return res.end(wav);
      }

      if (req.method !== 'GET') return json(res, 405, { error: 'Desteklenmeyen yöntem' });
      const file = normalize(join(PUBLIC, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
      if (!file.startsWith(PUBLIC + sep)) return json(res, 404, { error: 'Bulunamadı' });
      const data = await readFile(file).catch(() => null);
      if (!data) return json(res, 404, { error: 'Bulunamadı' });
      res.writeHead(200, { ...HEADERS, 'content-type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8` });
      res.end(data);
    } catch (error) {
      json(res, error.status ?? 400, { error: error.status ? error.message : 'Geçersiz istek' });
    }
  });
}

/** Kullanılabilir bütün beyinler; arayüzden değiştirilebilir. BRAIN varsayılanı seçer: claude | gemini | offline */
export function loadBrains(env) {
  const claude = env.CLAUDE_MODEL || 'haiku';
  const brains = { claude: { label: `Claude (${claude})`, plan: createClaude({ model: claude }) } };
  if (env.GEMINI_API_KEY) {
    const model = env.GEMINI_MODEL || 'gemini-3.8-flash';
    brains.gemini = { label: `Gemini (${model})`, plan: createGemini({ apiKey: env.GEMINI_API_KEY, model }) };
  }
  const defaultBrain = env.BRAIN || 'claude';
  if (defaultBrain !== 'offline' && !brains[defaultBrain]) throw new Error(defaultBrain === 'gemini' ? 'BRAIN=gemini için .env dosyasında GEMINI_API_KEY gerekli.' : `Bilinmeyen BRAIN: ${defaultBrain}`);
  return { brains, defaultBrain };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch { /* .env isteğe bağlı */ }
  const port = Number(process.env.PORT) || 5173;
  const { brains, defaultBrain } = loadBrains(process.env);
  createApp({ brains, defaultBrain }).listen(port, '127.0.0.1', () => {
    console.log(`Cyber Talk: http://localhost:${port}  (${brains[defaultBrain]?.label ?? 'çevrimdışı'})`);
  });
}
