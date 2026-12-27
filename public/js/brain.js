// Cümleyi plana çeviren beyinler: yerel sunucu (Claude/Gemini) ya da telefonda doğrudan Gemini.
import { validatePlan } from './actions.js';
import { createGemini } from './gemini.js';

const KEY = 'cyber-talk-gemini-key';

export class Brain {
  id = 'offline';
  options = [];

  constructor({ storage, direct = false }) { Object.assign(this, { storage, direct }); }

  get hasKey() { return Boolean(this.storage.getItem(KEY)); }
  setKey(value) { value ? this.storage.setItem(KEY, value) : this.storage.removeItem(KEY); }
  get ready() { return this.id !== 'offline' && (!this.direct || this.hasKey); }

  /** Kullanılabilir beyinleri bulur ve kayıtlı seçimi uygular. */
  async load(saved) {
    let status = { brains: [{ id: 'gemini', label: 'Gemini' }], default: 'gemini', voices: [] };
    if (!this.direct) {
      const res = await fetch('/api/status');
      status = await res.json();
    }
    this.options = [...status.brains, { id: 'offline' }];
    this.id = this.options.some((b) => b.id === saved) ? saved : status.default;
    return status;
  }

  async plan({ text, history, lang }) {
    if (this.direct) return createGemini({ apiKey: this.storage.getItem(KEY) })({ text, history, lang });
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, history, lang, brain: this.id }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    return validatePlan(body);
  }
}
