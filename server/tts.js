// Türkçe konuşma üretir. İki motor da bu bilgisayarda çalışır, metin internete gitmez.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../.voice/', import.meta.url));
const MODEL = 'tr_TR-dfki-medium';

/** Kurulu motorlar, tercih sırasıyla. */
export function availableVoices() {
  return [existsSync(`${DIR}${MODEL}.onnx`) && existsSync(`${DIR}bin/python`) && 'piper', process.platform === 'darwin' && 'yelda'].filter(Boolean);
}

function run(command, args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { timeout: 20_000, stdio: ['pipe', 'ignore', 'ignore'] });
    child.stdin.on('error', () => {});
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Ses üretilemedi'))));
    child.stdin.end(input);
  });
}

export async function synthesize(text, { voice = 'yelda', rate = 22050 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'cyber-talk-'));
  const file = join(dir, 'ses.wav');
  try {
    if (voice === 'piper') await run(`${DIR}bin/python`, ['-m', 'piper', '-m', MODEL, '--data-dir', DIR, '-f', file, '--', text]);
    // "[[" say için gömülü komut başlatır
    else await run('say', ['-v', 'Yelda', '-o', file, `--data-format=LEI16@${rate}`, '-f', '-'], text.replaceAll('[[', ''));
    return await readFile(file);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
