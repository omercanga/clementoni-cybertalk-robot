// Arayüz metinleri. Yeni dil eklemek için buraya bir sözlük, offline.js içine bir kalıp seti ekle.
const tr = {
  'app.tagline': 'Konuş, robotun yapsın',
  'settings.title': 'Ayarlar', 'settings.close': 'Kapat', 'settings.version': 'Sürüm {version}',
  'connect': 'Robota bağlan', 'connecting': 'Bağlanıyor', 'disconnect': 'Bağlantıyı kes',
  'driver.sim': 'Simülatör (robot bağlı değil)', 'driver.real': 'Robot: {name}',
  'stop': 'Dur', 'mic': 'Konuş', 'mic.stop': 'Dinlemeyi bitir', 'send': 'Gönder', 'input': 'Robota yaz', 'placeholder': 'Robota bir şey söyle',
  'suggestions': 'Öneriler', 'activity': 'Yapılanlar', 'chat': 'Sohbet', 'floor': 'Robotun üstten görünümü',
  'state.idle': 'Hazırım', 'state.listening': 'Seni dinliyorum', 'state.thinking': 'Düşünüyorum', 'state.speaking': 'Konuşuyorum', 'state.moving': 'Yapıyorum', 'state.stopped': 'Durdum', 'state.done': 'Bitti',
  'greeting': 'Merhaba! Ben Cyber Talk. Mikrofona dokunup benimle konuşabilir ya da aşağıdaki önerilerden birini seçebilirsin.',
  'stopped': 'Durdum.',
  'notice.connect': 'Robotun bağlı değil. Bağlanana kadar hareketleri ekrandaki robot yapar.',
  'notice.lost': 'Robotun bağlantısı koptu. Robot kapanmış ya da uzaklaşmış olabilir.',
  'notice.connected': '{name} bağlandı. Yerde, çevresi boş bir yerde oynat.',
  'notice.nostop': '{name} bağlandı, ama Dur komutu kapalı olduğu için hareket etmeyecek. Ayarlar, Laboratuvar bölümünde "Dur"u işaretle.',
  'notice.nobluetooth': 'Bu tarayıcı Bluetooth kullanamıyor. Bilgisayarda Chrome ya da Edge ile aç.',
  'notice.notfound': 'Robot seçilmedi. Listede yoksa robotu kapatıp aç ve başka bir uygulamaya bağlı olmadığından emin ol.',
  'notice.connectfail': 'Bağlanılamadı: {error}',
  'notice.ai': 'Yapay zekâ cevap veremedi ({error}). Bu kez basit komut olarak denedim.',
  'notice.nokey': 'Serbest sohbet için Gemini anahtarı gerekli. Anahtarsız da "etrafında dön" gibi komutları anlarım.',
  'notice.rejected': '{n} adımı yapamadığım için atladım.',
  'notice.audio': 'Robottan ses çıkmadı: {error}',
  'notice.uuid': 'Ek servis UUID biçimi hatalı.',
  'action.connect': 'Bağlan', 'action.retry': 'Tekrar dene', 'action.key': 'Anahtar ekle', 'action.settings': 'Ayarları aç',
  'skipped': 'Atlandı: {what}', 'error': 'Hata: {error}',
  'mic.unsupported': 'Bu tarayıcıda konuşma tanıma yok. Chrome kullan ya da yaz.',
  'mic.not-allowed': 'Mikrofon izni verilmedi. İzin verip tekrar dene ya da yazarak devam et.',
  'mic.no-speech': 'Seni duyamadım. Mikrofona yaklaşıp tekrar dener misin?',
  'mic.network': 'Konuşma tanıma hizmetine ulaşılamadı. Yazarak devam edebilirsin.',
  'mic.audio-capture': 'Mikrofon bulunamadı.', 'mic.other': 'Konuşma tanınamadı ({error}).',
  'set.language': 'Dil', 'set.brain': 'Yapay zekâ', 'set.key': 'Gemini API anahtarı', 'set.key.note': 'Anahtar yalnızca bu telefonda saklanır ve yalnızca Google\'a gönderilir.', 'set.key.save': 'Kaydet', 'set.key.saved': 'Kaydedildi',
  'set.voice': 'Konuşma sesi', 'set.speak': 'Cevapları sesli oku', 'set.voice.test': 'Sesi dinle',
  'set.audio': 'Ses nereden çıksın?', 'set.audio.mixed': 'Müzik ve bipler robottan, konuşma bu cihazdan', 'set.audio.robot': 'Hepsi robottan (konuşma zor anlaşılır)', 'set.audio.computer': 'Hepsi bu cihazdan',
  'set.turn': 'Tam tur süresi (saniye)', 'set.turn.note': 'Robot fazla dönüyorsa azalt, eksik dönüyorsa artır.', 'set.turn.test': 'Bir tur dene',
  'set.lab': 'Laboratuvar (gelişmiş)', 'lab.intro': 'Bir hareket yanlışsa baytını değiştir, dene ve "Çalıştı" kutusunu işaretle. Asistan yalnızca işaretli komutları kullanır. Hareket denemeleri 0,8 saniye sonra durur.',
  'lab.channel': 'Hareket kanalı', 'lab.choose': 'Seç', 'lab.first': 'Önce bağlan', 'lab.extra': 'Ek servis UUID', 'lab.extra.hint': 'bağlanmadan önce gir', 'lab.all': 'Bağlanırken tüm cihazları listele',
  'lab.command': 'Komut', 'lab.bytes': 'Bayt (hex)', 'lab.worked': 'Çalıştı', 'lab.try': 'Dene', 'lab.log': 'Bluetooth kaydı', 'lab.empty': 'Henüz bağlantı yok.', 'lab.audiotest': 'Robotun konuşmasını dene', 'lab.connectfirst': 'Önce robota bağlan.',
  'voice.piper': 'Doğal ses (Piper)', 'voice.yelda': 'Mac sesi (Yelda)', 'voice.native': 'Telefonun sesi', 'voice.browser': 'Tarayıcının sesi', 'voice.sample': 'Merhaba! Ben Cyber Talk. Birlikte oynayalım mı?',
  'brain.offline': 'Çevrimdışı (basit komutlar)', 'brain.gemini': 'Gemini',
  'scan.scanning': 'Robot aranıyor', 'scan.cancel': 'Vazgeç', 'scan.available': 'Bulunan robotlar', 'scan.none': 'Robot bulunamadı',
  'move.forward': 'İleri', 'move.backward': 'Geri', 'move.left': 'Sola dön', 'move.right': 'Sağa dön', 'move.time': '{what}, {s} sn', 'spin.left': '{n} tur sola', 'spin.right': '{n} tur sağa',
  'led.on': 'Gözler yandı', 'led.blink': 'Gözler yanıp sönüyor', 'led.alternate': 'Gözler sırayla yanıyor', 'led.off': 'Gözler söndü',
  'song.nese': 'Neşeye Övgü', 'song.yildiz': 'Daha Dün Annemizin', 'song.robot': 'Robot Ritmi', 'music': 'Müzik: {what}',
  'sound.laugh': 'Gülme sesi', 'sound.alarm': 'Alarm sesi', 'sound.alien': 'Uzaylı sesi', 'sound.laser': 'Lazer sesi', 'wait': 'Bekle, {s} sn', 'dance': 'Dans', 'stopaction': 'Dur',
};
const en = {
  'app.tagline': 'You talk, your robot does it',
  'settings.title': 'Settings', 'settings.close': 'Close', 'settings.version': 'Version {version}',
  'connect': 'Connect robot', 'connecting': 'Connecting', 'disconnect': 'Disconnect',
  'driver.sim': 'Simulator (robot not connected)', 'driver.real': 'Robot: {name}',
  'stop': 'Stop', 'mic': 'Talk', 'mic.stop': 'Finish listening', 'send': 'Send', 'input': 'Write to the robot', 'placeholder': 'Say something to the robot',
  'suggestions': 'Suggestions', 'activity': 'What it did', 'chat': 'Chat', 'floor': 'Top view of the robot',
  'state.idle': 'Ready', 'state.listening': 'Listening to you', 'state.thinking': 'Thinking', 'state.speaking': 'Talking', 'state.moving': 'On it', 'state.stopped': 'Stopped', 'state.done': 'Done',
  'greeting': 'Hi! I\'m Cyber Talk. Tap the microphone to talk to me, or pick one of the suggestions below.',
  'stopped': 'I stopped.',
  'notice.connect': 'Your robot isn\'t connected. Until it is, the robot on screen does the moves.',
  'notice.lost': 'The robot disconnected. It may be off or too far away.',
  'notice.connected': '{name} connected. Play on the floor with clear space around it.',
  'notice.nostop': '{name} connected, but it won\'t move because its Stop command is off. Tick "Stop" in Settings, Lab.',
  'notice.nobluetooth': 'This browser can\'t use Bluetooth. Open the page in Chrome or Edge on a computer.',
  'notice.notfound': 'No robot was selected. If it isn\'t in the list, turn it off and on, and make sure no other app is connected to it.',
  'notice.connectfail': 'Couldn\'t connect: {error}',
  'notice.ai': 'The AI couldn\'t answer ({error}). I tried it as a simple command this time.',
  'notice.nokey': 'Free conversation needs a Gemini key. Without one I still understand commands like "spin around".',
  'notice.rejected': 'I skipped {n} steps I can\'t do.',
  'notice.audio': 'No sound from the robot: {error}',
  'notice.uuid': 'The extra service UUID isn\'t valid.',
  'action.connect': 'Connect', 'action.retry': 'Try again', 'action.key': 'Add key', 'action.settings': 'Open settings',
  'skipped': 'Skipped: {what}', 'error': 'Error: {error}',
  'mic.unsupported': 'This browser has no speech recognition. Use Chrome, or type instead.',
  'mic.not-allowed': 'Microphone access was denied. Allow it and try again, or type instead.',
  'mic.no-speech': 'I couldn\'t hear you. Can you move closer and try again?',
  'mic.network': 'Couldn\'t reach speech recognition. You can type instead.',
  'mic.audio-capture': 'No microphone found.', 'mic.other': 'Speech wasn\'t recognized ({error}).',
  'set.language': 'Language', 'set.brain': 'AI', 'set.key': 'Gemini API key', 'set.key.note': 'The key is stored only on this phone and sent only to Google.', 'set.key.save': 'Save', 'set.key.saved': 'Saved',
  'set.voice': 'Speaking voice', 'set.speak': 'Read answers aloud', 'set.voice.test': 'Hear the voice',
  'set.audio': 'Where should sound play?', 'set.audio.mixed': 'Music and beeps from the robot, speech from this device', 'set.audio.robot': 'Everything from the robot (speech is hard to understand)', 'set.audio.computer': 'Everything from this device',
  'set.turn': 'Time for a full turn (seconds)', 'set.turn.note': 'Lower it if the robot turns too far, raise it if it stops short.', 'set.turn.test': 'Try one turn',
  'set.lab': 'Lab (advanced)', 'lab.intro': 'If a move is wrong, change its bytes, try it and tick "Works". The assistant only uses ticked commands. Test moves stop after 0.8 seconds.',
  'lab.channel': 'Motion channel', 'lab.choose': 'Choose', 'lab.first': 'Connect first', 'lab.extra': 'Extra service UUID', 'lab.extra.hint': 'enter before connecting', 'lab.all': 'List all devices when connecting',
  'lab.command': 'Command', 'lab.bytes': 'Bytes (hex)', 'lab.worked': 'Works', 'lab.try': 'Try', 'lab.log': 'Bluetooth log', 'lab.empty': 'No connection yet.', 'lab.audiotest': 'Try the robot\'s speech', 'lab.connectfirst': 'Connect the robot first.',
  'voice.piper': 'Natural voice (Piper)', 'voice.yelda': 'Mac voice (Yelda)', 'voice.native': 'Phone voice', 'voice.browser': 'Browser voice', 'voice.sample': 'Hi! I\'m Cyber Talk. Shall we play?',
  'brain.offline': 'Offline (simple commands)', 'brain.gemini': 'Gemini',
  'scan.scanning': 'Looking for the robot', 'scan.cancel': 'Cancel', 'scan.available': 'Robots found', 'scan.none': 'No robot found',
  'move.forward': 'Forward', 'move.backward': 'Backward', 'move.left': 'Turn left', 'move.right': 'Turn right', 'move.time': '{what}, {s} s', 'spin.left': '{n} turn left', 'spin.right': '{n} turn right',
  'led.on': 'Eyes on', 'led.blink': 'Eyes blinking', 'led.alternate': 'Eyes alternating', 'led.off': 'Eyes off',
  'song.nese': 'Ode to Joy', 'song.yildiz': 'Twinkle Twinkle', 'song.robot': 'Robot Rhythm', 'music': 'Music: {what}',
  'sound.laugh': 'Laugh', 'sound.alarm': 'Alarm', 'sound.alien': 'Alien sound', 'sound.laser': 'Laser sound', 'wait': 'Wait, {s} s', 'dance': 'Dance', 'stopaction': 'Stop',
};

/** Son yapılana göre öneriler. Her biri çevrimdışı da anlaşılan bir cümledir; `chat` yapay zekâ ister. */
const SUGGESTIONS = {
  tr: {
    start: ['Etrafında dön ve ışıkları yak', 'Bana bir şarkı çal', 'Dans et', 'Uzaylı sesi çıkar'],
    move: ['Şimdi geri gel', 'Sola dön sonra ileri git', 'Hızlı ileri git', 'Etrafında iki tur dön'],
    led: ['Gözlerini kırp', 'Işıkları sırayla yak', 'Işıkları söndür', 'Dans et'],
    music: ['Daha dün annemizin şarkısını çal', 'Robot ritmi müziği çal', 'Dans et', 'Gözlerini kırp'],
    unknown: ['İleri git', 'Etrafında dön', 'Işıkları yak', 'Müzik çal'],
    chat: ['Bana bir fıkra anlat', 'Bir bilmece sor', 'Polis arabası gibi yap', 'Nasılsın?'],
  },
  en: {
    start: ['Spin around and turn on the lights', 'Play me a song', 'Dance', 'Make an alien sound'],
    move: ['Now go backward', 'Turn left then go forward', 'Go forward fast', 'Spin around two times'],
    led: ['Blink your eyes', 'Alternate the lights', 'Turn off the lights', 'Dance'],
    music: ['Play twinkle twinkle music', 'Play the robot song', 'Dance', 'Blink your eyes'],
    unknown: ['Go forward', 'Spin around', 'Turn on the lights', 'Play music'],
    chat: ['Tell me a joke', 'Ask me a riddle', 'Act like a police car', 'How are you?'],
  },
};

export const LANGUAGES = { tr: { name: 'Türkçe', code: 'tr-TR', texts: tr }, en: { name: 'English', code: 'en-US', texts: en } };
let current = 'tr';
export const lang = () => current;
export const langCode = () => LANGUAGES[current].code;
export function setLang(id) { if (LANGUAGES[id]) current = id; }

export function t(key, values = {}) {
  const text = LANGUAGES[current].texts[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}

const number = (n) => n.toLocaleString(langCode(), { maximumFractionDigits: 2 });
export function describe(a) {
  switch (a.type) {
    case 'move': return t('move.time', { what: t(`move.${a.direction}`), s: number(a.seconds) });
    case 'spin': return t(`spin.${a.direction}`, { n: number(a.turns) });
    case 'led': return t(`led.${a.effect}`);
    case 'music': return t('music', { what: t(`song.${a.song}`) });
    case 'sound': return t(`sound.${a.sound}`);
    case 'wait': return t('wait', { s: number(a.seconds) });
    case 'dance': return t('dance');
    default: return t('stopaction');
  }
}

/** En çok dört öneri: önce modelinkiler, sonra duruma uygun hazır olanlar; az önce söylenen tekrar edilmez. */
export function suggest({ fromModel = [], actions = [], ai = false, understood = true, last = '' } = {}) {
  const sets = SUGGESTIONS[current];
  const types = new Set(actions.map((a) => a.type));
  const kind = !understood ? 'unknown' : types.has('music') || types.has('dance') ? 'music' : types.has('move') || types.has('spin') ? 'move' : types.has('led') ? 'led' : 'start';
  const pool = [...fromModel, ...(ai ? sets.chat.slice(0, 2) : []), ...sets[kind], ...sets.start];
  return [...new Set(pool)].filter((s) => s !== last).slice(0, 4);
}
