// Bu cihazdan konuşma. Motorlar: piper, yelda (yerel sunucu), native (telefon), browser ya da browser:<ses adı>.
import { hush, speak } from './speech.js';

export class DeviceVoice {
  engine = 'browser';
  speaking = false;
  #ctx = null;
  #ac = null;

  constructor({ native = null, onChange = () => {} } = {}) { Object.assign(this, { native, onChange }); }

  #set(speaking) {
    if (this.speaking === speaking) return;
    this.speaking = speaking;
    this.onChange(speaking);
  }

  #browser(text, lang, ac) {
    this.#set(true);
    speak(text, { lang, voiceURI: this.engine.split('browser:')[1], onEnd: () => { if (this.#ac === ac) this.#set(false); } });
  }

  async say(text, lang) {
    this.stop();
    if (!text) return;
    const ac = (this.#ac = new AbortController());
    const done = () => { if (this.#ac === ac) this.#set(false); };
    if (this.engine === 'native' && this.native) {
      this.#set(true);
      return this.native.speak(text, lang).catch(() => {}).then(done);
    }
    if (this.engine.startsWith('browser') || this.engine === 'native') return this.#browser(text, lang, ac);
    try {
      const res = await fetch('/api/tts', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: this.engine }) });
      if (!res.ok) throw new Error((await res.json()).error);
      this.#ctx ??= new AudioContext();
      await this.#ctx.resume();
      const source = this.#ctx.createBufferSource();
      source.buffer = await this.#ctx.decodeAudioData(await res.arrayBuffer());
      if (ac.signal.aborted) return;
      source.connect(this.#ctx.destination);
      ac.signal.addEventListener('abort', () => source.stop(), { once: true });
      source.onended = done;
      this.#set(true);
      source.start();
    } catch {
      if (!ac.signal.aborted) this.#browser(text, lang, ac); // cevap sessiz kalmasın
    }
  }

  stop() {
    this.#ac?.abort();
    this.#ac = null;
    hush();
    this.native?.hush();
    this.#set(false);
  }
}
