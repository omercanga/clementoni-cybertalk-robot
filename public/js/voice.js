// Bilgisayar hoparlöründen konuşma: yerel motor (Piper/Yelda) ya da tarayıcının kendi sesi.
import { hush, speak } from './speech.js';

export class ComputerVoice {
  engine = 'browser';
  speaking = false;
  #ctx = null;
  #ac = null;

  async say(text) {
    this.stop();
    if (this.engine === 'browser') return speak(text);
    const ac = (this.#ac = new AbortController());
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
      this.speaking = true;
      source.onended = () => { if (this.#ac === ac) this.speaking = false; };
      source.start();
    } catch {
      if (!ac.signal.aborted) speak(text); // cevap sessiz kalmasın
    }
  }

  stop() {
    this.#ac?.abort();
    this.speaking = false;
    hush();
  }
}
