// Ağ olmadan çalışan basit komut ayrıştırıcı.
const PATTERNS = {
  tr: {
    numbers: { yarım: 0.5, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 },
    split: /,\s|\s(?:ve|sonra|ardından)(?=\s|$)/u,
    seconds: 'saniye', turns: '(?:tur|kere|kez)',
    fast: /hızlı|çabuk/, left: /(^|\s)sol/, right: /(^|\s)sağ/, dance: /dans|oyna(\s|$)/, spin: /etraf|(^|\s)tur(\s|$)|çevren/,
    forward: /ileri|düz git|öne/, backward: /(^|\s)geri|arkaya/, turn: /(^|\s)dön(\s|$)/, wait: /bekle/,
    light: /ışı|led|göz|lamba/, alternate: /sırayla|dönüşümlü|sırasıyla/, blink: /yanıp|kırp|flaş/, off: /sön|kapa/,
    music: /müzi|şarkı|melodi/, yildiz: /yıldız|daha dün/, robot: /robot|ritim|ritm/,
    laugh: /(^|\s)gül(\s|$)|kahkaha/, alarm: /alarm/, alien: /uzaylı/, laser: /lazer/,
    stopped: 'Durdum.', ok: 'Tamam, yapıyorum!', unknown: 'Bunu anlayamadım. Aşağıdaki önerilerden birini deneyebilirsin.',
  },
  en: {
    numbers: { half: 0.5, one: 1, once: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 },
    split: /,\s|\s(?:and then|and|then)(?=\s|$)/u,
    seconds: 'seconds?', turns: '(?:turns?|times?)',
    fast: /fast|quick/, left: /(^|\s)left/, right: /(^|\s)right/, dance: /danc/, spin: /(^|\s)(spin|twirl)|turn (a)?round/,
    forward: /forward|ahead|straight/, backward: /back/, turn: /$^/, wait: /wait/,
    light: /light|led|eyes?(\s|$)|lamp/, alternate: /altern|one by one|take turns/, blink: /blink|flash|wink/, off: /(^|\s)(off|close)(\s|$)/,
    music: /music|song|melody/, yildiz: /twinkle|star/, robot: /robot|rhythm/,
    laugh: /laugh|giggle/, alarm: /alarm|siren/, alien: /alien/, laser: /laser/,
    stopped: 'I stopped.', ok: 'Okay, on it!', unknown: 'I didn\'t get that. You can try one of the suggestions below.',
  },
};
// Güvenlik: "dur" her dilde, seçili dilden bağımsız çalışır.
const STOP_WORDS = new Set(['dur', 'durdur', 'kes', 'yeter', 'stop', 'halt', 'freeze', 'enough']);

const normalize = (text, lang) => String(text).toLocaleLowerCase(lang).replace(/[^\p{L}\p{N}.,]+/gu, ' ').trim();

/** Kısa ve net durdurma isteği mi? Uzun cümledeki "dur" ("ileri git sonra dur") plan sayılır. */
export function isStop(text) {
  const w = normalize(text, 'tr').split(/[\s.,]+/).filter(Boolean);
  return w.length > 0 && w.length <= 3 && w.some((x) => STOP_WORDS.has(x));
}

function amount(text, unit, numbers) {
  const m = text.match(new RegExp(`(\\d+(?:[.,]\\d+)?|${Object.keys(numbers).join('|')})\\s+${unit}`, 'u'));
  if (!m) return undefined;
  return numbers[m[1]] ?? Number(m[1].replace(',', '.'));
}

function parseClause(c, p) {
  if (p.dance.test(c)) return [{ type: 'dance' }];
  const seconds = amount(c, p.seconds, p.numbers);
  const speed = p.fast.test(c) ? 2 : 1;
  const left = p.left.test(c);
  const direction = left ? 'left' : 'right';
  const out = [];

  if (p.spin.test(c)) out.push({ type: 'spin', direction, turns: amount(c, p.turns, p.numbers) ?? 1 });
  else if (left || p.right.test(c)) out.push(seconds ? { type: 'move', direction, speed, seconds } : { type: 'spin', direction, turns: 0.25 });
  else if (p.forward.test(c)) out.push({ type: 'move', direction: 'forward', speed, seconds: seconds ?? 2 });
  else if (p.backward.test(c)) out.push({ type: 'move', direction: 'backward', speed, seconds: seconds ?? 2 });
  else if (p.turn.test(c)) out.push({ type: 'spin', direction: 'right', turns: 1 });
  else if (p.wait.test(c)) out.push({ type: 'wait', seconds: seconds ?? 1 });

  if (p.light.test(c)) out.push({ type: 'led', effect: ['alternate', 'blink', 'off'].find((e) => p[e].test(c)) ?? 'on' });
  if (p.music.test(c)) out.push({ type: 'music', song: ['yildiz', 'robot'].find((s) => p[s].test(c)) ?? 'nese' });
  for (const sound of ['laugh', 'alarm', 'alien', 'laser']) if (p[sound].test(c)) out.push({ type: 'sound', sound });
  return out;
}

export function offlinePlan(text, lang = 'tr') {
  const p = PATTERNS[lang] ?? PATTERNS.tr;
  if (isStop(text)) return { reply: p.stopped, actions: [{ type: 'stop' }] };
  const actions = normalize(text, lang).split(p.split).flatMap((c) => parseClause(c.trim(), p));
  return actions.length ? { reply: p.ok, actions } : { reply: p.unknown, mood: 'curious', actions: [], understood: false };
}
