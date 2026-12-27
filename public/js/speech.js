const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

const ERRORS = {
  'not-allowed': 'Mikrofon izni verilmedi. Adres çubuğundan izin verebilirsin.',
  'no-speech': 'Ses duymadım, tekrar dener misin?',
  network: 'Konuşma tanıma hizmetine ulaşılamadı. Yazarak devam edebilirsin.',
  'audio-capture': 'Mikrofon bulunamadı.',
};

export function listen({ onInterim, onFinal, onError, onEnd }) {
  const rec = new Recognition();
  rec.lang = 'tr-TR';
  rec.interimResults = true;
  rec.onresult = (e) => {
    const result = e.results[e.results.length - 1];
    (result.isFinal ? onFinal : onInterim)(result[0].transcript);
  };
  rec.onerror = (e) => { if (e.error !== 'aborted') onError(ERRORS[e.error] ?? `Konuşma tanıma hatası: ${e.error}`); };
  rec.onend = onEnd;
  rec.start();
  return () => rec.abort();
}

export function speak(text) {
  if (!globalThis.speechSynthesis || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'tr-TR';
  speechSynthesis.speak(u);
}
export const hush = () => globalThis.speechSynthesis?.cancel();
