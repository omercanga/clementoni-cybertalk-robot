// Doğrulanmış planı sırayla sürücüye uygular. Her hareket "stop" ile biter.
export const DEFAULT_TURN_SECONDS = 2.5;

export function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => { clearTimeout(t); signal?.removeEventListener('abort', done); resolve(); };
    const t = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}

const DANCE = [
  { type: 'led', effect: 'alternate' },
  { type: 'music', song: 'robot' },
  { type: 'move', direction: 'left', speed: 2, seconds: 0.6 },
  { type: 'move', direction: 'right', speed: 2, seconds: 1.2 },
  { type: 'move', direction: 'left', speed: 2, seconds: 0.6 },
  { type: 'move', direction: 'forward', speed: 1, seconds: 0.5 },
  { type: 'move', direction: 'backward', speed: 1, seconds: 0.5 },
  { type: 'spin', direction: 'right', turns: 1 },
];

export class Runner {
  #ac = null;
  #current = Promise.resolve();
  #generation = 0;

  constructor({ driver, player, turnSeconds = DEFAULT_TURN_SECONDS, onEvent = () => {}, wait = sleep }) {
    Object.assign(this, { driver, player, turnSeconds, onEvent, wait });
  }

  get running() { return this.#ac !== null; }

  /** onStart: önceki plan durduktan sonra, bu plan başlamadan çağrılır. */
  async run(actions, { onStart = () => {} } = {}) {
    const generation = ++this.#generation;
    await this.#halt();
    // Beklerken yeni bir "dur" ya da plan geldiyse bu plan geçersizdir.
    if (generation !== this.#generation) return;
    const ac = new AbortController();
    this.#ac = ac;
    onStart();
    this.#current = this.#execute(actions, ac);
    await this.#current;
  }

  async stop() {
    this.#generation++;
    await this.#halt();
  }

  async #halt() {
    this.#ac?.abort();
    this.player.stop();
    if (this.driver.supports('stop')) {
      try { await this.driver.send('stop'); } catch (error) { this.onEvent({ kind: 'error', error }); }
    }
    await this.#current;
  }

  async #execute(actions, ac) {
    // index: adımın kullanıcıya gösterilen plandaki yeri
    const queue = actions.flatMap((a, index) => (a.type === 'dance' ? DANCE : [a]).map((action) => ({ action, index })));
    const background = [];
    try {
      for (const { action, index } of queue) {
        if (ac.signal.aborted) break;
        await this.#perform(action, index, ac.signal, background);
      }
      await Promise.all(background);
    } catch (error) {
      this.player.stop();
      this.onEvent({ kind: 'error', error });
    } finally {
      if (this.#ac === ac) this.#ac = null;
      this.onEvent({ kind: 'idle', aborted: ac.signal.aborted });
    }
  }

  async #perform(action, index, signal, background) {
    const start = () => this.onEvent({ kind: 'start', action, index });
    const skip = () => this.onEvent({ kind: 'skipped', action, index });
    switch (action.type) {
      case 'move': return this.#motion(action, `${action.direction}${action.speed}`, action.seconds, signal, start, skip);
      case 'spin': return this.#motion(action, `${action.direction}1`, action.turns * this.turnSeconds, signal, start, skip);
      case 'led': {
        const command = `led_${action.effect}`;
        if (!this.driver.supports(command)) return skip();
        start();
        return this.driver.send(command);
      }
      case 'music':
        start();
        background.push(this.player.play(action.song));
        return;
      case 'sound': {
        start();
        const command = `sound_${action.sound}`;
        if (this.driver.supports(command)) return this.driver.send(command);
        background.push(this.player.effect(action.sound));
        return;
      }
      case 'wait':
        start();
        return this.wait(action.seconds * 1000, signal);
      case 'stop':
        start();
        this.player.stop();
        if (this.driver.supports('stop')) await this.driver.send('stop');
    }
  }

  async #motion(action, command, seconds, signal, start, skip) {
    // Durduramadığımız hareketi başlatmayız.
    if (!this.driver.supports(command) || !this.driver.supports('stop')) return skip();
    start();
    try {
      await this.driver.send(command);
      await this.wait(seconds * 1000, signal);
    } finally {
      await this.driver.send('stop');
    }
  }
}
