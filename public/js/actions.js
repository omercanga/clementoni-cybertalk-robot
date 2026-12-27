// Asistanın yapabileceği her şeyin tek kaynağı. Tarayıcı ve sunucu ortak kullanır.
export const DIRECTIONS = ['forward', 'backward', 'left', 'right'];
export const LED_EFFECTS = ['on', 'blink', 'alternate', 'off'];
export const SONGS = ['nese', 'yildiz', 'robot'];
export const SOUNDS = ['laugh', 'alarm', 'alien', 'laser'];
/** Robotun cevaba eşlik eden bip duygusu. */
export const MOODS = ['happy', 'curious', 'surprised', 'sad'];
export const ACTION_TYPES = ['move', 'spin', 'led', 'music', 'sound', 'dance', 'wait', 'stop'];

export const LIMITS = { actions: 12, moveSeconds: 10, waitSeconds: 10, turns: 3, replyChars: 400, suggestionChars: 48 };

const clamp = (value, min, max, fallback) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
};

function cleanAction(a) {
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'move':
      if (!DIRECTIONS.includes(a.direction)) return null;
      return {
        type: 'move',
        direction: a.direction,
        speed: a.speed === 2 ? 2 : 1,
        seconds: clamp(a.seconds, 0.2, LIMITS.moveSeconds, 2),
      };
    case 'spin':
      return {
        type: 'spin',
        direction: a.direction === 'left' ? 'left' : 'right',
        turns: clamp(a.turns, 0.25, LIMITS.turns, 1),
      };
    case 'led':
      return LED_EFFECTS.includes(a.effect) ? { type: 'led', effect: a.effect } : null;
    case 'music':
      return { type: 'music', song: SONGS.includes(a.song) ? a.song : SONGS[0] };
    case 'sound':
      return SOUNDS.includes(a.sound) ? { type: 'sound', sound: a.sound } : null;
    case 'wait':
      return { type: 'wait', seconds: clamp(a.seconds, 0.1, LIMITS.waitSeconds, 1) };
    case 'dance':
    case 'stop':
      return { type: a.type };
    default:
      return null;
  }
}

/** Güvenilmeyen planı beyaz listeye ve sınırlara indirger. */
export function validatePlan(raw) {
  const list = Array.isArray(raw?.actions) ? raw.actions : [];
  const cleaned = list.map(cleanAction);
  const valid = cleaned.filter(Boolean);
  return {
    reply: typeof raw?.reply === 'string' ? raw.reply.slice(0, LIMITS.replyChars) : '',
    mood: MOODS.includes(raw?.mood) ? raw.mood : 'happy',
    suggestions: (Array.isArray(raw?.suggestions) ? raw.suggestions : [])
      .filter((s) => typeof s === 'string' && s.trim()).slice(0, 3).map((s) => s.trim().slice(0, LIMITS.suggestionChars)),
    actions: valid.slice(0, LIMITS.actions),
    rejected: list.length - Math.min(valid.length, LIMITS.actions),
  };
}
