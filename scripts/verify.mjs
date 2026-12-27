// Tek kanıt komutu: testleri çalıştırır, komut + çıktı + sonucu evidence/latest/report.md dosyasına yazar.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}evidence/latest/`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 120_000 });
const commit = run('git', ['rev-parse', '--short', 'HEAD']);
const report = [`# Kanıt`, `Tarih: ${new Date().toISOString()}`, `Temel commit: ${commit.status === 0 ? commit.stdout.trim() : 'yok'}`,
  'Kapsam: simülatör, sahte Bluetooth, sahte Gemini. Gerçek robot sınanmadı.'];
const runAsync = (args) => new Promise((resolve) => {
  const child = spawn('npm', args, { cwd: root, timeout: 120_000 });
  let text = '';
  child.stdout.on('data', (d) => { text += d; });
  child.stderr.on('data', (d) => { text += d; });
  child.on('error', (e) => { text += e.message; });
  child.on('close', (code) => resolve({ args, code, text: text.trim() }));
});

// Birbirinden bağımsızlar; aynı anda çalışırlar.
const results = await Promise.all([runAsync(['test']), runAsync(['run', 'e2e'])]);
const ok = results.every((r) => r.code === 0);
for (const { args, code, text } of results) {
  console.log(text);
  report.push(`## npm ${args.join(' ')} → ${code === 0 ? 'GEÇTİ' : 'KALDI'}`, '```', text, '```');
}
writeFileSync(`${out}report.md`, report.join('\n\n') + '\n');
console.log(`\n${ok ? 'KANIT TAMAM' : 'KANIT YOK'}: evidence/latest/report.md`);
process.exit(ok ? 0 : 1);
