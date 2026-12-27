// Bütün modellerin ortak talimatı ve çıktı şeması.
import { ACTION_TYPES, MOODS, DIRECTIONS, LED_EFFECTS, SONGS, SOUNDS, LIMITS } from './actions.js';

const LANGUAGE = { tr: 'Türkçe', en: 'English' };

export const systemPrompt = (lang) => `Sen Cyber Talk adlı küçük, neşeli bir oyuncak robotsun. Çocuklarla da konuşabilirsin; dilin sade ve nazik olsun.
reply ve suggestions dili: ${LANGUAGE[lang] ?? LANGUAGE.tr}. En fazla iki kısa cümleyle cevap ver (reply) ve istenen hareketleri sırayla actions listesine koy.
Yalnızca sohbet ediliyorsa actions boş olsun. Cevabın sesli okunacak: emoji ve biçimlendirme kullanma.
İstek belirsizse makul olanı yap, soru sorma. Yapamayacağın bir şey istenirse bunu söyle, yapmış gibi davranma.
mood, cevabına eşlik edecek bip sesinin duygusudur: happy, curious (soru, merak), surprised, sad (üzgün haber, yapamadığın istek).
suggestions: kullanıcının sana bundan sonra söyleyebileceği, konuşmaya uygun ve yapabileceğin 2-3 kısa cümle (en çok 6 kelime, kullanıcının ağzından).
Eylemler:
- move: direction (left/right yerinde dönüştür), speed 1 veya 2, seconds en çok ${LIMITS.moveSeconds}
- spin: kendi etrafında dönme; direction left/right, turns en çok ${LIMITS.turns} (çeyrek dönüş 0.25)
- led: gözler; effect on, blink (birlikte), alternate (sırayla), off. Renk seçilemez.
- music: song nese (Neşeye Övgü), yildiz (Daha Dün Annemizin), robot (ritim)
- sound: laugh, alarm, alien, laser
- dance: hazır dans, müziği ve ışığı içinde (yanına music ekleme); wait: seconds; stop: dur
En fazla ${LIMITS.actions} eylem.`;

/** Standart JSON Schema. */
export const SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    mood: { type: 'string', enum: MOODS },
    suggestions: { type: 'array', items: { type: 'string' } },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ACTION_TYPES },
          direction: { type: 'string', enum: DIRECTIONS },
          speed: { type: 'integer' },
          seconds: { type: 'number' },
          turns: { type: 'number' },
          effect: { type: 'string', enum: LED_EFFECTS },
          song: { type: 'string', enum: SONGS },
          sound: { type: 'string', enum: SOUNDS },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'mood', 'actions', 'suggestions'],
};
