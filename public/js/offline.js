// Ağ olmadan çalışan basit Türkçe komut ayrıştırıcı.
const NUMBERS = { yarım: 0.5, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
const STOP_WORDS = new Set(['dur', 'durdur', 'stop', 'kes', 'yeter']);

const normalize = (text) => String(text).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}.,]+/gu, ' ').trim();
const words = (text) => normalize(text).split(/[\s.,]+/).filter(Boolean);

/** Kısa ve net durdurma isteği mi? Uzun cümledeki "dur" ("ileri git sonra dur") plan sayılır. */
export function isStop(text) {
  const w = words(text);
  return w.length > 0 && w.length <= 3 && w.some((x) => STOP_WORDS.has(x));
}

function amount(text, unit) {
  const m = text.match(new RegExp(`(\\d+(?:[.,]\\d+)?|${Object.keys(NUMBERS).join('|')})\\s+${unit}`, 'u'));
  if (!m) return undefined;
  return NUMBERS[m[1]] ?? Number(m[1].replace(',', '.'));
}

function parseClause(c) {
  const seconds = amount(c, 'saniye');
  const speed = /hızlı|çabuk/.test(c) ? 2 : 1;
  const left = /(^|\s)sol/.test(c);
  const right = /(^|\s)sağ/.test(c);
  const out = [];

  if (/dans|oyna(\s|$)/.test(c)) return [{ type: 'dance' }];

  if (/etraf|(^|\s)tur(\s|$)|çevren/.test(c)) {
    out.push({ type: 'spin', direction: left ? 'left' : 'right', turns: amount(c, 'tur') ?? amount(c, 'kere') ?? amount(c, 'kez') ?? 1 });
  } else if (left || right) {
    out.push(seconds
      ? { type: 'move', direction: left ? 'left' : 'right', speed, seconds }
      : { type: 'spin', direction: left ? 'left' : 'right', turns: 0.25 });
  } else if (/ileri|düz git|öne/.test(c)) {
    out.push({ type: 'move', direction: 'forward', speed, seconds: seconds ?? 2 });
  } else if (/(^|\s)geri|arkaya/.test(c)) {
    out.push({ type: 'move', direction: 'backward', speed, seconds: seconds ?? 2 });
  } else if (/(^|\s)dön(\s|$)/.test(c)) {
    out.push({ type: 'spin', direction: 'right', turns: 1 });
  } else if (/bekle/.test(c)) {
    out.push({ type: 'wait', seconds: seconds ?? 1 });
  }

  if (/ışı|led|göz|lamba/.test(c)) {
    let effect = 'on';
    if (/sırayla|dönüşümlü|sırasıyla/.test(c)) effect = 'alternate';
    else if (/yanıp|kırp|flaş/.test(c)) effect = 'blink';
    else if (/sön|kapa/.test(c)) effect = 'off';
    out.push({ type: 'led', effect });
  }
  if (/müzi|şarkı|melodi/.test(c)) {
    out.push({ type: 'music', song: /yıldız|daha dün/.test(c) ? 'yildiz' : /robot|ritim|ritm/.test(c) ? 'robot' : 'nese' });
  }
  if (/(^|\s)gül(\s|$)|kahkaha/.test(c)) out.push({ type: 'sound', sound: 'laugh' });
  if (/alarm/.test(c)) out.push({ type: 'sound', sound: 'alarm' });
  if (/uzaylı/.test(c)) out.push({ type: 'sound', sound: 'alien' });
  if (/lazer/.test(c)) out.push({ type: 'sound', sound: 'laser' });
  return out;
}

export function offlinePlan(text) {
  if (isStop(text)) return { reply: 'Durdum.', actions: [{ type: 'stop' }] };
  const actions = normalize(text)
    .split(/,\s|\s(?:ve|sonra|ardından)(?=\s|$)/u)
    .flatMap((c) => parseClause(c.trim()));
  return actions.length
    ? { reply: 'Tamam, yapıyorum!', actions }
    : { reply: 'Bunu anlayamadım. "Etrafında dön", "ışıkları yak" ya da "müzik çal" diyebilirsin.', mood: 'curious', actions: [] };
}
