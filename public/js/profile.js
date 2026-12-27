// Komut adı → bayt eşlemesi. Kullanıcı robotta görüp onaylayana kadar hiçbiri doğrulanmış sayılmaz.
// Adaylar Clementoni *Evolution* robotundan (github.com/Giwi/iRobot); Cyber Talk'ta çalıştığı bilinmiyor.
export const COMMANDS = [
  ['stop', 'Dur', '580000000000'], // tahmin: kaynakta dur komutu yok
  ['forward1', 'İleri, hız 1', '580100000000'],
  ['forward2', 'İleri, hız 2', '580200000000'],
  ['backward1', 'Geri, hız 1', '580500000000'],
  ['backward2', 'Geri, hız 2', '580600000000'],
  ['left1', 'Sola, hız 1', '580900000000'],
  ['left2', 'Sola, hız 2', '580a00000000'],
  ['right1', 'Sağa, hız 1', '580d00000000'],
  ['right2', 'Sağa, hız 2', '580e00000000'],
  ['led_on', 'LED yanık', ''],
  ['led_blink', 'LED birlikte yanıp sönme', ''],
  ['led_alternate', 'LED dönüşümlü', ''],
  ['led_off', 'LED kapalı', ''],
  ['sound_laugh', 'Ses: gülme', '580000001d00'],
  ['sound_alarm', 'Ses: alarm', '580000001a00'],
  ['sound_alien', 'Ses: uzaylı', '580000001b00'],
  ['sound_laser', 'Ses: lazer', '580000002b00'],
].map(([id, label, hex]) => ({ id, label, hex }));

const KEY = 'cyber-talk-profile-v1';

export function parseHex(text) {
  const hex = String(text).replace(/0x|[\s:,-]/gi, '');
  if (!hex || hex.length % 2 || /[^0-9a-f]/i.test(hex) || hex.length > 40) return null;
  return Uint8Array.from(hex.match(/../g), (b) => parseInt(b, 16));
}
export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export class Profile {
  constructor(storage) {
    this.storage = storage;
    this.entries = Object.fromEntries(COMMANDS.map((c) => [c.id, { hex: c.hex, verified: false }]));
    try {
      const saved = JSON.parse(storage?.getItem(KEY) ?? '{}');
      for (const id of Object.keys(this.entries)) {
        if (typeof saved[id]?.hex === 'string') this.entries[id] = { hex: saved[id].hex, verified: saved[id].verified === true };
      }
    } catch { /* bozuk kayıt: adaylarla devam */ }
  }
  setHex(id, hex) { this.entries[id] = { hex, verified: false }; this.save(); }
  setVerified(id, verified) { this.entries[id].verified = verified && parseHex(this.entries[id].hex) !== null; this.save(); }
  isVerified(id) { return this.entries[id]?.verified === true && parseHex(this.entries[id].hex) !== null; }
  bytes(id) { return parseHex(this.entries[id]?.hex ?? ''); }
  save() { this.storage?.setItem(KEY, JSON.stringify(this.entries)); }
}
