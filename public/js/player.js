// Bilgisayar hoparlöründen çalan kısa melodiler. Notalar: [MIDI numarası, vuruş].
export const SONGS = {
  nese: { bpm: 150, notes: [[64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1],[64,1.5],[62,.5],[62,2]] },
  yildiz: { bpm: 140, notes: [[60,1],[60,1],[67,1],[67,1],[69,1],[69,1],[67,2],[65,1],[65,1],[64,1],[64,1],[62,1],[62,1],[60,2]] },
  robot: { bpm: 260, notes: [[48,1],[60,1],[55,1],[60,1],[51,1],[63,1],[58,1],[63,1],[53,1],[65,1],[60,1],[65,1],[55,1],[67,1],[62,1],[67,1],[48,1],[60,1],[55,1],[60,1],[51,1],[63,1],[58,1],[63,1],[60,2]] },
};
export const EFFECTS = {
  laugh: { bpm: 420, notes: [[76,1],[72,1],[76,1],[72,1],[74,1],[69,1]] },
  alarm: { bpm: 240, notes: [[81,1],[74,1],[81,1],[74,1],[81,1],[74,1]] },
  alien: { bpm: 480, notes: [[60,1],[67,1],[63,1],[71,1],[66,1],[74,1],[69,1]] },
  laser: { bpm: 900, notes: [[96,1],[91,1],[86,1],[81,1],[76,1],[71,1],[66,1]] },
};

/** Konuşmaya eşlik eden kısa duygu bipleri; robot hoparlörünün güçlü aralığında (yaklaşık 590-1050 Hz). */
export const MOOD_BEEPS = {
  happy: { bpm: 600, notes: [[76, 1], [79, 1], [84, 2]] },
  curious: { bpm: 480, notes: [[76, 1], [74, 1], [81, 2]] },
  surprised: { bpm: 700, notes: [[74, 1], [84, 3], [81, 1]] },
  sad: { bpm: 260, notes: [[79, 1], [76, 1], [74, 2]] },
};

export class Player {
  #ctx = null;
  #active = new Set();
  #stopSong = null;

  /** Aynı anda tek şarkı çalar; yenisi eskisini keser. */
  play(name) {
    this.#stopSong?.();
    return this.#sequence(SONGS[name], (cancel) => { this.#stopSong = cancel; });
  }
  effect(name) { return this.#sequence(EFFECTS[name]); }
  get playing() { return this.#active.size > 0; }
  get voices() { return this.#active.size; }

  stop() { for (const cancel of [...this.#active]) cancel(); }

  #sequence({ bpm, notes }, onStart = () => {}) {
    this.#ctx ??= new AudioContext();
    const ctx = this.#ctx;
    ctx.resume();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const beat = 60 / bpm;
    let offset = 0.03;
    const oscillators = notes.map(([midi, beats]) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      const at = ctx.currentTime + offset;
      const length = beats * beat;
      env.gain.setValueAtTime(0.07, at);
      env.gain.exponentialRampToValueAtTime(0.001, at + length * 0.95);
      osc.connect(env).connect(gain);
      osc.start(at);
      osc.stop(at + length);
      offset += length;
      return osc;
    });
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        this.#active.delete(finish);
        for (const osc of oscillators) { try { osc.stop(); } catch { /* zaten bitti */ } }
        gain.disconnect();
        resolve();
      };
      const timer = setTimeout(finish, offset * 1000);
      this.#active.add(finish);
      onStart(finish);
    });
  }
}
