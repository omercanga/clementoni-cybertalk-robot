// Tarayıcının konuşma tanıma ve okuma özellikleri.
const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

/** onError'a hata kodu gider; metni arayüz seçer. */
export function listen({ lang, onInterim, onFinal, onError, onEnd }) {
  const rec = new Recognition();
  rec.lang = lang;
  rec.interimResults = true;
  rec.onresult = (e) => {
    const result = e.results[e.results.length - 1];
    (result.isFinal ? onFinal : onInterim)(result[0].transcript);
  };
  rec.onerror = (e) => { if (e.error !== 'aborted') onError(e.error); };
  rec.onend = onEnd;
  rec.start();
  return () => rec.stop();
}

export const browserVoices = (lang) => (globalThis.speechSynthesis?.getVoices() ?? []).filter((v) => v.lang.replace('_', '-').startsWith(lang.slice(0, 2)));

export function speak(text, { lang, voiceURI, onEnd = () => {} }) {
  if (!globalThis.speechSynthesis) return onEnd();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voice = browserVoices(lang).find((v) => v.voiceURI === voiceURI);
  if (voice) u.voice = voice;
  u.onend = u.onerror = onEnd;
  speechSynthesis.speak(u);
}
export const hush = () => globalThis.speechSynthesis?.cancel();
