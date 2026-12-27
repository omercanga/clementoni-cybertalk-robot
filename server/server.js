import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGemini } from './gemini.js';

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
  return { text, history };
}

export function createApp({ plan = null, model = null } = {}) {
  return createServer(async (req, res) => {
    try {
      const { hostname } = new URL(`http://${req.headers.host}`);
      if (hostname !== 'localhost' && hostname !== '127.0.0.1') return json(res, 403, { error: 'Yasak adres' });
      const { pathname } = new URL(req.url, 'http://localhost');

      if (pathname === '/api/status' && req.method === 'GET') return json(res, 200, { gemini: plan !== null, model });

      if (pathname === '/api/chat' && req.method === 'POST') {
        if (req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, { error: 'Yasak kaynak' });
        if (!plan) return json(res, 503, { error: 'Gemini anahtarı ayarlı değil' });
        const input = parseChat(await readBody(req));
        try { return json(res, 200, await plan(input)); }
        catch (error) {
          console.error('Gemini hatası:', error.message);
          return json(res, 502, { error: error.message });
        }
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch { /* .env isteğe bağlı */ }
  const { GEMINI_API_KEY: apiKey, GEMINI_MODEL, PORT } = process.env;
  const model = GEMINI_MODEL || 'gemini-3.8-flash';
  const port = Number(PORT) || 5173;
  createApp(apiKey ? { plan: createGemini({ apiKey, model }), model } : {}).listen(port, '127.0.0.1', () => {
    console.log(`Cyber Talk: http://localhost:${port}  (${apiKey ? model : 'çevrimdışı, Gemini anahtarı yok'})`);
  });
}
