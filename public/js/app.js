import { describe, validatePlan } from './actions.js';
import { BleDriver, KNOWN_SERVICES } from './ble.js';
import { isStop, offlinePlan } from './offline.js';
import { Player } from './player.js';
import { COMMANDS, Profile, parseHex } from './profile.js';
import { RobotAudio } from './robot-audio.js';
import { DEFAULT_TURN_SECONDS, Runner, sleep } from './runner.js';
import { startView } from './sim-view.js';
import { SimulatorDriver } from './simulator.js';
import { canListen, listen } from './speech.js';
import { ComputerVoice } from './voice.js';

const $ = (id) => document.getElementById(id);
const AUDIO_KEY = 'cyber-talk-audio-mode-v2';
const VOICE_KEY = 'cyber-talk-voice';
const TURN_KEY = 'cyber-talk-turn-seconds';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const history = [];
let aiReady = false;
let warnedSimulator = false;
let request = 0; // Eski isteğin geç gelen planı robotu oynatmasın.

const simulator = new SimulatorDriver();
const player = new Player();
const voice = new ComputerVoice();
const profile = new Profile(localStorage);
const ble = new BleDriver({
  bluetooth: navigator.bluetooth,
  profile,
  onLog: logBle,
  onDisconnect: () => {
    const stopped = runner.stop();
    runner.driver = simulator;
    notice('Robotun bağlantısı koptu. Simülatöre dönüldü.');
    renderConnection();
    return stopped;
  },
});
const robotAudio = new RobotAudio({ ble, onError: (error) => notice(`Robottan ses çıkmadı: ${error.message}`) });
/** 'mixed' (varsayılan): müzik ve duygu bipleri robottan, konuşma bilgisayardan; 'robot': hepsi robottan; 'computer': hepsi bilgisayardan. */
const audioMode = () => (runner.driver === ble && ble.canPlayAudio ? localStorage.getItem(AUDIO_KEY) ?? 'mixed' : 'computer');
const musicOutput = () => (audioMode() === 'computer' ? player : robotAudio);
const sound = {
  play: (name) => musicOutput().play(name),
  effect: (name) => musicOutput().effect(name),
  say: (text, mood) => {
    if (audioMode() === 'robot') return robotAudio.say(text);
    if (audioMode() === 'mixed') robotAudio.beep(mood);
    voice.say(text);
  },
  stop: () => { robotAudio.stop(); player.stop(); voice.stop(); },
};
const runner = new Runner({
  driver: simulator,
  player: sound,
  turnSeconds: Number(localStorage.getItem(TURN_KEY)) || DEFAULT_TURN_SECONDS,
  onEvent: showActivity,
});

function addMessage(kind, text) {
  const li = document.createElement('li');
  li.className = kind;
  li.textContent = text;
  $('messages').append(li);
  li.scrollIntoView({ block: 'nearest' });
  return li;
}
const notice = (text) => addMessage('notice', text);

function showActivity(event) {
  if (event.kind === 'idle') return;
  const li = document.createElement('li');
  li.className = event.kind;
  if (event.kind === 'error') li.textContent = `Hata: ${event.error.message}`;
  else li.textContent = event.kind === 'skipped' ? `Atlandı (Laboratuvar'da doğrulanmadı): ${describe(event.action)}` : describe(event.action);
  $('activity').append(li);
}

async function stopAll() {
  request++;
  await runner.stop();
}

async function askAi(text) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, history: history.slice(-10) }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return validatePlan(body);
}

async function handle(text) {
  text = text.trim();
  if (!text) return;
  addMessage('user', text);
  $('examples').hidden = true;

  if (isStop(text)) {
    await stopAll();
    addMessage('robot', 'Durdum.');
    return;
  }

  const id = ++request;
  let plan;
  if (aiReady) {
    const thinking = addMessage('robot thinking', 'Düşünüyor');
    try { plan = await askAi(text); }
    catch (error) {
      if (id !== request) return;
      notice(`Yapay zekâ cevap veremedi (${error.message}). Basit komutlarla devam ediyorum.`);
    } finally { thinking.remove(); }
  }
  if (id !== request) return;
  plan ??= validatePlan(offlinePlan(text));

  if (plan.reply) {
    addMessage('robot', plan.reply);
    history.push({ role: 'user', text }, { role: 'model', text: plan.reply });
  }
  const say = () => { if (plan.reply && $('speak').checked) sound.say(plan.reply, plan.mood); };
  if (plan.rejected) notice(`${plan.rejected} geçersiz eylem atlandı.`);
  if (plan.actions.length) {
    $('activity').replaceChildren();
    if (runner.driver === simulator && navigator.bluetooth && !warnedSimulator) {
      warnedSimulator = true;
      notice('Robot bağlı değil, hareketler yalnızca ekranda. "Robota bağlan" düğmesine bas.');
    }
    await runner.run(plan.actions, { onStart: say });
  } else say();
}

// --- Sohbet ---
$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('text').value;
  $('text').value = '';
  handle(text);
});
$('examples').addEventListener('click', (e) => { if (e.target.matches('button')) handle(e.target.textContent); });
$('stop').addEventListener('click', stopAll);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') stopAll(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
window.addEventListener('pagehide', stopAll);

let cancelListening = null;
function setListening(on) {
  $('mic').setAttribute('aria-pressed', String(on));
  $('mic').textContent = on ? 'Dinliyorum' : 'Konuş';
  if (!on) { cancelListening = null; $('text').value = ''; }
}
if (!canListen) {
  $('mic').disabled = true;
  $('mic').title = 'Bu tarayıcı konuşma tanımayı desteklemiyor. Chrome kullan.';
}
$('mic').addEventListener('click', () => {
  if (cancelListening) return cancelListening();
  voice.stop();
  setListening(true);
  cancelListening = listen({
    onInterim: (t) => { $('text').value = t; if (isStop(t)) stopAll(); },
    onFinal: handle,
    onError: notice,
    onEnd: () => setListening(false),
  });
});

// --- Bağlantı ---
function renderConnection() {
  const real = runner.driver === ble;
  $('driver-status').textContent = real ? `Robot: ${ble.name}` : 'Simülatör (robot bağlı değil)';
  $('connect').textContent = real ? 'Bağlantıyı kes' : 'Robota bağlan';
  $('arena').style.opacity = real ? 0.35 : 1;
  const options = real ? ble.characteristics.map((c) => new Option(c.uuid, c.uuid)) : [];
  $('target').replaceChildren(new Option(real ? 'Seç' : 'Önce bağlan', ''), ...options);
  $('target').value = real ? ble.target?.uuid ?? '' : '';
  renderCommands();
}

$('connect').addEventListener('click', async () => {
  if (runner.driver === ble) { await stopAll(); return ble.disconnect(); }
  if (!navigator.bluetooth) return notice('Bu tarayıcı Bluetooth bağlantısını desteklemiyor. Chrome ya da Edge kullan.');
  const extra = $('extra-service').value.trim().toLowerCase();
  if (extra && !UUID.test(extra)) return notice('Ek servis UUID biçimi hatalı.');
  $('connect').disabled = true;
  try {
    await stopAll();
    await ble.connect(extra ? [extra] : [], { showAll: $('show-all').checked });
    runner.driver = ble;
    warnedSimulator = false;
    renderConnection();
    notice(ble.supports('stop')
      ? `${ble.name} bağlandı.`
      : `${ble.name} bağlandı. Dur komutu kapalı olduğu için hareket etmeyecek; Laboratuvar'da "Dur"u işaretle.`);
  } catch (error) {
    // NotFoundError: kullanıcı pencereyi kapattı ya da bilinen servis yok.
    notice(error.name === 'NotFoundError'
      ? 'Robot seçilmedi ya da tanınan bir servis bulunamadı.'
      : `Bağlanılamadı: ${error.message}`);
  } finally {
    $('connect').disabled = false;
  }
});

// --- Laboratuvar ---
function logBle(line) {
  const log = $('ble-log');
  const lines = log.dataset.used ? log.textContent.split('\n') : [];
  log.dataset.used = '1';
  log.textContent = [...lines, line].slice(-200).join('\n');
  log.scrollTop = log.scrollHeight;
}

async function tryCommand(id) {
  try {
    const motion = /[12]$/.test(id);
    if (motion && !profile.frames('stop')) throw new Error('önce geçerli bir Dur komutu gir');
    await ble.transmit(id);
    if (motion) {
      await sleep(800);
      await ble.transmit('stop');
    }
  } catch (error) { logBle(`Gönderilemedi: ${error.message}`); }
}

function renderCommands() {
  const connected = runner.driver === ble;
  $('commands').replaceChildren(...COMMANDS.map(({ id, label }) => {
    const row = document.createElement('tr');
    row.dataset.command = id;
    const hex = Object.assign(document.createElement('input'), { type: 'text', value: profile.entries[id].hex, spellcheck: false, ariaLabel: `${label} baytları` });
    const test = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Dene', disabled: !connected, ariaLabel: `Dene: ${label}` });
    const ok = Object.assign(document.createElement('input'), { type: 'checkbox', checked: profile.isVerified(id), ariaLabel: `Çalıştı: ${label}` });
    hex.addEventListener('input', () => { profile.setHex(id, hex.value); ok.checked = false; });
    test.addEventListener('click', () => tryCommand(id));
    ok.addEventListener('change', () => { profile.setVerified(id, ok.checked); ok.checked = profile.isVerified(id); });
    for (const cell of [label, hex, test, ok]) {
      const td = document.createElement('td');
      td.append(cell);
      row.append(td);
    }
    return row;
  }));
}
$('voice').addEventListener('change', (e) => {
  voice.engine = e.target.value;
  localStorage.setItem(VOICE_KEY, voice.engine);
});
$('voice-test').addEventListener('click', () => voice.say('Merhaba! Ben Cyber Talk. Bugün hava çok güzel, birlikte oynayalım mı?'));
$('audio-test').addEventListener('click', async () => {
  if (!ble.canPlayAudio) return logBle('Ses denemesi için önce robota bağlan.');
  await stopAll();
  robotAudio.say('Merhaba, ben Cyber Talk. Bugün hava çok güzel.');
});
for (const input of document.querySelectorAll('[name=audio]')) {
  input.checked = input.value === (localStorage.getItem(AUDIO_KEY) ?? 'mixed');
  input.addEventListener('change', () => localStorage.setItem(AUDIO_KEY, input.value));
}
$('lab-open').addEventListener('click', () => $('lab').showModal());
$('lab-close').addEventListener('click', () => $('lab').close());
$('target').addEventListener('change', (e) => ble.selectTarget(e.target.value));
$('turn-seconds').value = runner.turnSeconds;
$('turn-seconds').addEventListener('change', (e) => {
  const v = Math.min(10, Math.max(0.5, Number(e.target.value) || DEFAULT_TURN_SECONDS));
  e.target.value = v;
  runner.turnSeconds = v;
  localStorage.setItem(TURN_KEY, v);
});

// --- Başlangıç ---
startView(simulator, { arena: $('arena') });
renderConnection();
addMessage('robot', 'Merhaba! Ben Cyber Talk. Ne yapmamı istersin?');
try {
  const status = await (await fetch('/api/status')).json();
  aiReady = status.ai;
  const names = { piper: 'Doğal ses (Piper)', yelda: 'Mac sesi (Yelda)', browser: 'Tarayıcının sesi' };
  const voices = [...status.voices, 'browser'];
  $('voice').replaceChildren(...voices.map((v) => new Option(names[v], v)));
  const savedVoice = localStorage.getItem(VOICE_KEY);
  $('voice').value = voice.engine = voices.includes(savedVoice) ? savedVoice : voices[0];
  $('brain-status').textContent = aiReady ? `Yapay zekâ: ${status.label}` : 'Çevrimdışı: temel komutlar';
} catch {
  $('brain-status').textContent = 'Sunucuya ulaşılamıyor: temel komutlar';
}

// e2e kontrolü için salt okunur bakış.
window.__cyberTalk = { voice, simulator, runner, player, knownServices: KNOWN_SERVICES };
