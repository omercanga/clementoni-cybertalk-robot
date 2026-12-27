import { validatePlan } from './actions.js';
import { SCHEMA, systemPrompt } from './prompt.js';

// Gemini şema türlerini büyük harfle ister.
const GEMINI_SCHEMA = JSON.parse(JSON.stringify(SCHEMA), (key, value) => (key === 'type' && typeof value === 'string' ? value.toUpperCase() : value));

export function createGemini({ apiKey, model = 'gemini-3.8-flash', baseUrl = 'https://generativelanguage.googleapis.com', fetch = (...args) => globalThis.fetch(...args) }) {
  return async function plan({ text, history, lang }) {
    const res = await fetch(`${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(lang) }] },
        contents: [...history, { role: 'user', text }].map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: { responseMimeType: 'application/json', responseSchema: GEMINI_SCHEMA },
      }),
    });
    if (!res.ok) {
      const detail = (await res.json().catch(() => null))?.error?.status ?? '';
      throw new Error(`Gemini ${res.status} ${detail}`.trim());
    }
    const parts = (await res.json()).candidates?.[0]?.content?.parts ?? [];
    const json = parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
    let raw;
    try { raw = JSON.parse(json); } catch { throw new Error('Gemini geçerli bir plan döndürmedi'); }
    return validatePlan(raw);
  };
}
