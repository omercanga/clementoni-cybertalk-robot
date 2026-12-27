// macOS'un yerleşik Türkçe sesiyle WAV üretir. Metin internete gitmez.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const canSpeak = process.platform === 'darwin';

export async function synthesize(text, rate) {
  const dir = await mkdtemp(join(tmpdir(), 'cyber-talk-'));
  const file = join(dir, 'ses.wav');
  try {
    await new Promise((resolve, reject) => {
      const child = spawn('say', ['-v', 'Yelda', '-r', '150', '-o', file, `--data-format=LEI16@${rate}`, '-f', '-'], { timeout: 15_000, stdio: ['pipe', 'ignore', 'ignore'] });
      child.stdin.on('error', () => {});
      child.on('error', reject);
      child.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Mac sesi üretilemedi (Yelda sesi yüklü mü?)'))));
      child.stdin.end(text.replaceAll('[[', '')); // "[[" say için gömülü komut başlatır
    });
    return await readFile(file);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
