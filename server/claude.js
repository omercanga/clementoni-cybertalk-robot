// Bilgisayarda oturum açılmış Claude Code'u beyin olarak kullanır; API anahtarı gerekmez.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { validatePlan } from '../public/js/actions.js';
import { SCHEMA, systemPrompt } from '../public/js/prompt.js';

const TIMEOUT_MS = 25_000;

function runClaude(args, input) {
  return new Promise((resolve, reject) => {
    const { GEMINI_API_KEY, ...env } = process.env; // başka sağlayıcının anahtarını aktarma
    const child = spawn('claude', args, { cwd: tmpdir(), env, timeout: TIMEOUT_MS, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => {}); // süreç erken kapanırsa sonucu 'close' bildirir
    child.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'claude komutu bulunamadı' : e.message)));
    child.on('close', (code, signal) => {
      if (code === 0) return resolve(out);
      console.error('claude çıktısı:', (err || out).slice(0, 500));
      reject(new Error(signal ? 'Claude zaman aşımına uğradı' : `Claude ${code} koduyla kapandı`));
    });
    child.stdin.end(input);
  });
}

export function createClaude({ model = 'haiku', run = runClaude } = {}) {
  const argsFor = (lang) => [
    '-p', '--model', model, '--output-format', 'json', '--json-schema', JSON.stringify(SCHEMA), '--system-prompt', systemPrompt(lang),
    // Yalnızca metin üretir: araç, MCP, skill, ayar ve oturum kaydı yok.
    '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence',
  ];
  return async function plan({ text, history, lang }) {
    const input = `Konuşma (JSON). "message" alanına cevap ver:\n${JSON.stringify({
      history: history.map((m) => ({ from: m.role === 'user' ? 'user' : 'robot', text: m.text })),
      message: text,
    })}`;
    const out = await run(argsFor(lang), input);
    let result;
    try { result = JSON.parse(out); } catch { /* aşağıda ele alınır */ }
    if (!result || result.is_error || !result.structured_output) throw new Error('Claude geçerli bir plan döndürmedi');
    return validatePlan(result.structured_output);
  };
}
