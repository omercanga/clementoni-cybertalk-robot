// Konuşma, şarkı ve efektleri robotun hoparlörüne sırayla gönderir.
import { encodeAdpcm } from './adpcm.js';
import { EFFECTS, MOOD_BEEPS, SONGS } from './player.js';

// Mac mikrofonuyla ölçüldü (docs/PROTOCOL.md): ilk örnek düşük 4 bitte, robot saniyede yaklaşık 3910 örnek çalar.
export const ROBOT_RATE = 3910;
const LOW_FIRST = true;
const SPEECH_RATE = 4000; // aradaki %2 fark yalnızca sesi hafif kalınlaştırır

// Robot hoparlörünün ölçülen tepkisini dengeleyen kazançlar [Hz, dB]. 800-900 Hz'te güçlü çınlar, 500 Hz altını çalamaz.
const SPEAKER_EQ = [[0, -60], [200, -40], [300, -20], [400, 5], [500, 13], [600, 3], [700, -2], [800, -11], [900, -10.5], [1000, -5.5], [1100, -4], [1200, -1.5], [1300, 2], [1400, 1], [1500, 0], [1600, 1.5], [1700, -2], [1800, 1.5], [2000, 1.5]];
const TAPS = 101;

function speakerDb(f) {
  const i = Math.max(1, SPEAKER_EQ.findIndex(([hz]) => hz >= f));
  const [[f0, g0], [f1, g1]] = [SPEAKER_EQ[i - 1], SPEAKER_EQ[i]];
  return g0 + ((g1 - g0) * (f - f0)) / (f1 - f0);
}

function equalizer(rate) {
  const gain = (f) => 10 ** (speakerDb(f) / 20);
  const bins = 256;
  return Float64Array.from({ length: TAPS }, (_, n) => {
    const t = n - (TAPS - 1) / 2;
    let sum = 0;
    for (let k = 0; k < bins; k++) sum += gain(((k + 0.5) * rate) / 2 / bins) * Math.cos((Math.PI * (k + 0.5) * t) / bins);
    return (sum / bins) * (0.5 - 0.5 * Math.cos((2 * Math.PI * (n + 1)) / (TAPS + 1)));
  });
}

/** Konuşmayı robotun hoparlörü için hazırlar: tepkiyi dengele, kısık heceleri yükselt. */
export function clarify(pcm, rate) {
  const taps = equalizer(rate);
  const shaped = Float64Array.from({ length: pcm.length + TAPS }, (_, i) => {
    let sum = 0;
    for (let k = Math.max(0, i - pcm.length + 1); k < TAPS && k <= i; k++) sum += taps[k] * pcm[i - k];
    return sum;
  });
  const normalize = (x, to) => {
    const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
    return x.map((v) => (v * to) / peak);
  };
  let level = 0;
  const decay = Math.exp(-1 / (rate * 0.03));
  const even = normalize(shaped, 1).map((v) => {
    level = Math.max(Math.abs(v), level * decay);
    return v / Math.sqrt(Math.max(0.08, level));
  });
  return Int16Array.from(normalize(even, 26000));
}

// MIDI notaları. Ölçüm: 660-785 Hz robotta 1300-1570 Hz'ten yaklaşık 3 kat güçlü ve daha az cırtlak.
const SONG_TOP = 81; // 880 Hz
const LOWEST = 71; // 494 Hz; altını hoparlör çalamıyor, bir oktav yukarı alınır (en çok 932 Hz)
const EFFECT_TOP = 93; // 1760 Hz; üstü 3910 örnek/sn'ye sığmaz

export function renderNotes({ bpm, notes }, rate, { effect = false } = {}) {
  const beat = 60 / bpm;
  const pcm = new Int16Array(Math.ceil(notes.reduce((sum, [, b]) => sum + b, 0) * beat * rate));
  const top = Math.max(...notes.map(([midi]) => midi));
  const shift = effect ? Math.min(0, 12 * Math.floor((EFFECT_TOP - top) / 12)) : 12 * Math.floor((SONG_TOP - top) / 12);
  let start = 0;
  for (const [midi, beats] of notes) {
    let note = midi + shift;
    while (!effect && note < LOWEST) note += 12;
    const freq = 440 * 2 ** ((note - 69) / 12);
    const loud = Math.min(28000, 16000 * 10 ** (speakerDb(freq) / 40));
    const phase = (2 * Math.PI * freq) / rate; // sinüs: üst sesler 2 kHz sınırını aşıp cızırdar
    const length = beats * beat * rate;
    for (let i = 0; i < length && start + i < pcm.length; i++) {
      const fade = Math.exp((-3 * i) / length);
      pcm[Math.floor(start + i)] = loud * Math.sin(phase * i) * fade;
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
      return pcm.map((v) => (v * 20000) / peak);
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

  play(name) { return this.#add(() => renderNotes(SONGS[name], ROBOT_RATE)); }
  effect(name) { return this.#add(() => renderNotes(EFFECTS[name], ROBOT_RATE, { effect: true })); }
  beep(mood) { return this.#add(() => renderNotes(MOOD_BEEPS[mood], ROBOT_RATE, { effect: true })); }
  say(text) {
    const { signal } = this.#ac;
    const pcm = this.speech(text, SPEECH_RATE, signal);
    pcm.catch(() => {}); // hata sıra gelince bildirilir
    return this.#add(async () => clarify(await pcm, SPEECH_RATE));
  }

  stop() {
    this.#ac.abort();
    this.#ac = new AbortController();
  }

  #add(getPcm) {
    const { signal } = this.#ac;
    this.#queue = this.#queue.then(async () => {
      if (signal.aborted) return;
      try {
        const pcm = await getPcm();
        if (!signal.aborted) await this.ble.playAudio(encodeAdpcm(pcm, LOW_FIRST), ROBOT_RATE, signal);
      } catch (error) { if (!signal.aborted) this.onError(error); }
    });
    return this.#queue;
  }
}
