// Telefon uygulamasının web dosyalarını hazırlar: public/ + Capacitor köprüsü. Anahtar ya da .env içermez.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const www = `${root}www/`;
rmSync(www, { recursive: true, force: true });
cpSync(`${root}public`, www, { recursive: true });
mkdirSync(`${www}vendor`);
cpSync(`${root}node_modules/@capacitor/core/dist/capacitor.js`, `${www}vendor/capacitor.js`);
const html = readFileSync(`${www}index.html`, 'utf8');
const marker = '<script type="module" src="js/app.js"></script>';
if (!html.includes(marker)) throw new Error('index.html içinde app.js satırı bulunamadı');
writeFileSync(`${www}index.html`, html.replace(marker, `<script src="vendor/capacitor.js"></script>\n${marker}`));
