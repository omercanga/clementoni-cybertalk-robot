// Konuşma, şarkı ve efektleri robotun hoparlörüne sırayla gönderir.
import { encodeAdpcm } from './adpcm.js';
import { EFFECTS, SONGS } from './player.js';

/** Laboratuvar'da kulakla seçilen biçimler. */
export const AUDIO_FORMATS = {
  1: { rate: 8000, lowFirst: true, word: 'Bir' },
  2: { rate: 8000, lowFirst: false, word: 'İki' },
  3: { rate: 4000, lowFirst: true, word: 'Üç' },
  4: { rate: 4000, lowFirst: false, word: 'Dört' },
};

export function renderNotes({ bpm, notes }, rate) {
  const beat = 60 / bpm;
  const pcm = new Int16Array(Math.ceil(notes.reduce((sum, [, b]) => sum + b, 0) * beat * rate));
  let start = 0;
  for (const [midi, beats] of notes) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const length = beats * beat * rate;
    for (let i = 0; i < length && start + i < pcm.length; i++) {
      const fade = Math.exp((-3 * i) / length);
      pcm[Math.floor(start + i)] = (Math.sin((2 * Math.PI * freq * i) / rate) > 0 ? 9000 : -9000) * fade;
    }
    start += length;
  }
  return pcm;
}

/** WAV içindeki 16 bit veriyi okur ve sesi yükseltir. */
export function wavToPcm(buffer) {
  const view = new DataView(buffer);
  const tag = (at) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  for (let at = 12; at + 8 <= buffer.byteLength;) {
    const size = view.getUint32(at + 4, true);
    if (tag(at) === 'data') {
      const count = Math.floor(Math.min(size, buffer.byteLength - at - 8) / 2);
      const pcm = Int16Array.from({ length: count }, (_, i) => view.getInt16(at + 8 + i * 2, true));
      const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 1);
      return pcm.map((v) => (v * 26000) / peak);
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('Ses dosyası okunamadı');
}

async function fetchSpeech(text, rate, signal) {
  const res = await fetch('/api/tts', { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, rate }) });
  if (!res.ok) throw new Error((await res.json()).error);
  return wavToPcm(await res.arrayBuffer());
}

export class RobotAudio {
  #queue = Promise.resolve();
  #ac = new AbortController();

  constructor({ ble, onError = () => {}, speech = fetchSpeech }) { Object.assign(this, { ble, onError, speech }); }

  play(name, format) { return this.#add(() => renderNotes(SONGS[name], format.rate), format); }
  effect(name, format) { return this.#add(() => renderNotes(EFFECTS[name], format.rate), format); }
  say(text, format) {
    const { signal } = this.#ac;
    const pcm = this.speech(text, format.rate, signal);
    pcm.catch(() => {}); // hata sıra gelince bildirilir
    return this.#add(() => pcm, format);
  }

  stop() {
    this.#ac.abort();
    this.#ac = new AbortController();
  }

  #add(getPcm, format) {
    const { signal } = this.#ac;
    this.#queue = this.#queue.then(async () => {
      if (signal.aborted) return;
      try {
        const pcm = await getPcm();
        if (!signal.aborted) await this.ble.playAudio(encodeAdpcm(pcm, format.lowFirst), format.rate, signal);
      } catch (error) { if (!signal.aborted) this.onError(error); }
    });
    return this.#queue;
  }
}
