// Komut adı → bayt eşlemesi. Buradaki baytlar gerçek Cyber Talk'ta denendi (docs/PROTOCOL.md), hazır doğrulanmış gelir.
// Kullanıcı bir baytı değiştirirse o komut yeniden doğrulanana kadar asistana kapanır.
// LED efektleri "/" ile ayrılmış kareler olabilir; sürücü bunları sırayla tekrarlar.
export const COMMANDS = [
  ['stop', 'Dur', '000000000000'],
  ['forward1', 'İleri, hız 1', '018000018000'],
  ['forward2', 'İleri, hız 2', '01ff0001ff00'],
  ['backward1', 'Geri, hız 1', '028000028000'],
  ['backward2', 'Geri, hız 2', '02ff0002ff00'],
  ['left1', 'Sola, hız 1', '018000028000'],
  ['left2', 'Sola, hız 2', '01ff0002ff00'],
  ['right1', 'Sağa, hız 1', '028000018000'],
  ['right2', 'Sağa, hız 2', '02ff0001ff00'],
  ['led_on', 'LED yanık', '03'],
  ['led_blink', 'LED birlikte yanıp sönme', '03/00'],
  ['led_alternate', 'LED dönüşümlü', '01/02'],
  ['led_off', 'LED kapalı', '00'],
].map(([id, label, hex]) => ({ id, label, hex }));

const KEY = 'cyber-talk-profile-v3';
const OLD_KEY = 'cyber-talk-profile-v2'; // Hazır baytların doğrulanmamış geldiği sürüm

export function parseHex(text) {
  const hex = String(text).replace(/0x|[\s:,-]/gi, '');
  if (!hex || hex.length % 2 || /[^0-9a-f]/i.test(hex) || hex.length > 40) return null;
  return Uint8Array.from(hex.match(/../g), (b) => parseInt(b, 16));
}
export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export class Profile {
  constructor(storage) {
    this.storage = storage;
    this.entries = Object.fromEntries(COMMANDS.map((c) => [c.id, { hex: c.hex, verified: true }]));
    try {
      const current = storage?.getItem(KEY);
      const saved = JSON.parse(current ?? storage?.getItem(OLD_KEY) ?? '{}');
      for (const id of Object.keys(this.entries)) {
        const unchanged = !current && saved[id]?.hex === this.entries[id].hex;
        if (typeof saved[id]?.hex === 'string' && !unchanged) this.entries[id] = { hex: saved[id].hex, verified: saved[id].verified === true };
      }
    } catch { /* bozuk kayıt: adaylarla devam */ }
  }
  setHex(id, hex) { this.entries[id] = { hex, verified: false }; this.save(); }
  setVerified(id, verified) { this.entries[id].verified = verified && this.frames(id) !== null; this.save(); }
  isVerified(id) { return this.entries[id]?.verified === true && this.frames(id) !== null; }
  /** Bayt kareleri; yalnız LED komutları birden çok kare içerebilir. Geçersizse null. */
  frames(id) {
    const frames = (this.entries[id]?.hex ?? '').split('/').map(parseHex);
    return frames.includes(null) || (frames.length > 1 && !id.startsWith('led_')) ? null : frames;
  }
  save() { this.storage?.setItem(KEY, JSON.stringify(this.entries)); }
}
