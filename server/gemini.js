import { ACTION_TYPES, DIRECTIONS, LED_EFFECTS, SONGS, SOUNDS, LIMITS, validatePlan } from '../public/js/actions.js';

const SYSTEM = `Sen Cyber Talk adlı küçük, neşeli bir oyuncak robotsun. Çocuklarla da konuşabilirsin; dilin sade ve nazik olsun.
Kullanıcının dilinde en fazla iki kısa cümleyle cevap ver (reply) ve istenen hareketleri sırayla actions listesine koy.
Yalnızca sohbet ediliyorsa actions boş olsun. Yapamayacağın bir şey istenirse bunu söyle, yapmış gibi davranma.
Eylemler:
- move: direction (left/right yerinde dönüştür), speed 1 veya 2, seconds en çok ${LIMITS.moveSeconds}
- spin: kendi etrafında dönme; direction left/right, turns en çok ${LIMITS.turns} (çeyrek dönüş 0.25)
- led: gözler; effect on, blink (birlikte), alternate (sırayla), off. Renk seçilemez.
- music: song nese (Neşeye Övgü), yildiz (Daha Dün Annemizin), robot (ritim)
- sound: laugh, alarm, alien, laser
- dance: hazır dans; wait: seconds; stop: dur
En fazla ${LIMITS.actions} eylem.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    actions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING', enum: ACTION_TYPES },
          direction: { type: 'STRING', enum: DIRECTIONS },
          speed: { type: 'INTEGER' },
          seconds: { type: 'NUMBER' },
          turns: { type: 'NUMBER' },
          effect: { type: 'STRING', enum: LED_EFFECTS },
          song: { type: 'STRING', enum: SONGS },
          sound: { type: 'STRING', enum: SOUNDS },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'actions'],
};

export function createGemini({ apiKey, model = 'gemini-3.8-flash', baseUrl = 'https://generativelanguage.googleapis.com', fetch = globalThis.fetch }) {
  return async function plan({ text, history }) {
    const res = await fetch(`${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [...history, { role: 'user', text }].map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA },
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
