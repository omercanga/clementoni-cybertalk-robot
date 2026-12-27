import { validatePlan } from './actions.js';
import { BleDriver, KNOWN_SERVICES } from './ble.js';
import { Brain } from './brain.js';
import { LANGUAGES, describe, lang, langCode, setLang, suggest, t } from './i18n.js';
import { native } from './native.js';
import { isStop, offlinePlan } from './offline.js';
import { Player } from './player.js';
import { COMMANDS, Profile } from './profile.js';
import { RobotAudio } from './robot-audio.js';
import { DEFAULT_TURN_SECONDS, Runner, sleep } from './runner.js';
import { startView } from './sim-view.js';
import { SimulatorDriver } from './simulator.js';
import { browserVoices, canListen, listen } from './speech.js';
import { VERSION } from './version.js';
import { DeviceVoice } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const saved = {
  get: (key, fallback = null) => localStorage.getItem(`cyber-talk-${key}`) ?? fallback,
  set: (key, value) => localStorage.setItem(`cyber-talk-${key}`, value),
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const bluetooth = native?.bluetooth ?? navigator.bluetooth;
const history = [];
let serverVoices = [];
let warnedSimulator = false;
let leaving = false; // Bağlantıyı kullanıcı mı kesti?
let request = 0; // Eski isteğin geç gelen planı robotu oynatmasın.
let lastSuggestions = {};

const brain = new Brain({ storage: localStorage, direct: native !== null });
const simulator = new SimulatorDriver();
const player = new Player();
const voice = new DeviceVoice({ native, onChange: renderState });
const profile = new Profile(localStorage);
const ble = new BleDriver({
  bluetooth,
  profile,
  onLog: logBle,
  onDisconnect: () => {
    const stopped = runner.stop();
    runner.driver = simulator;
    if (!leaving) notice(t('notice.lost'), { action: 'connect', kind: 'warn' });
    leaving = false;
    renderConnection();
    return stopped;
  },
});
const robotAudio = new RobotAudio({ ble, onError: (error) => notice(t('notice.audio', { error: error.message }), { kind: 'warn' }) });

/** 'mixed' (varsayılan): müzik ve bipler robottan, konuşma cihazdan; 'robot': hepsi robottan; 'computer': hepsi cihazdan. */
function audioMode() {
  if (runner.driver !== ble || !ble.canPlayAudio) return 'computer';
  const mode = saved.get('audio-mode-v2', 'mixed');
  return mode === 'robot' && !canRobotSpeak() ? 'mixed' : mode;
}
/** Robotun konuşması Mac'in Türkçe sesiyle üretilir. */
const canRobotSpeak = () => lang() === 'tr' && serverVoices.includes('yelda');
const musicOutput = () => (audioMode() === 'computer' ? player : robotAudio);
const sound = {
  play: (name) => musicOutput().play(name),
  effect: (name) => musicOutput().effect(name),
  say: (text, mood) => {
    if (audioMode() === 'robot') return robotAudio.say(text);
    if (audioMode() === 'mixed') robotAudio.beep(mood);
    voice.say(text, langCode());
  },
  stop: () => { robotAudio.stop(); player.stop(); voice.stop(); },
};
const runner = new Runner({
  driver: simulator,
  player: sound,
  turnSeconds: Number(saved.get('turn-seconds')) || DEFAULT_TURN_SECONDS,
  onEvent: showActivity,
});

// --- Durum: robotun yüzü ve tek satırlık açıklama ---
let listening = false;
let thinking = false;
let doing = null;
let flash = null; // kısa süre görünen "Bitti" / "Durdum"
let flashTimer;
function flashState(key) {
  clearTimeout(flashTimer);
  flash = key;
  flashTimer = setTimeout(() => { flash = null; renderState(); }, 2500);
  renderState();
}
function renderState() {
  const state = listening ? 'listening' : thinking ? 'thinking' : doing ? 'moving' : voice.speaking ? 'speaking' : flash ?? 'idle';
  $('face').dataset.state = state;
  $('face').classList.toggle('talking', voice.speaking);
  const text = state === 'moving' ? describe(doing) : t(`state.${state}`);
  if ($('state').textContent !== text) $('state').textContent = text;
  document.body.classList.toggle('busy', thinking || Boolean(doing) || voice.speaking);
}

// --- Sohbet, bildirimler ve öneriler ---
function addMessage(kind, text) {
  const li = el('li', { className: kind, textContent: text });
  $('messages').append(li);
  $('messages').scrollTop = $('messages').scrollHeight;
  return li;
}

// Bildirim ya da klavye alanı daraltınca son mesaj görünür kalsın.
new ResizeObserver(() => { $('messages').scrollTop = $('messages').scrollHeight; }).observe($('messages'));

const NOTICE_ACTIONS = {
  connect: ['action.connect', () => connect()],
  key: ['action.key', () => { openSettings(); $('key').focus(); }],
  settings: ['action.settings', () => openSettings()],
};
/** action: NOTICE_ACTIONS adı ya da "Tekrar dene" için bir işlev. */
function notice(text, { action, kind = 'info' } = {}) {
  for (const old of $('notices').children) if (old.dataset.text === text) old.remove();
  const li = el('li', { className: kind }, el('span', { textContent: text }));
  li.dataset.text = text;
  if (action && !(action === 'connect' && !bluetooth)) {
    const [label, act] = typeof action === 'function' ? ['action.retry', action] : NOTICE_ACTIONS[action];
    li.append(el('button', { type: 'button', textContent: t(label), onclick: () => { li.remove(); act(); } }));
  }
  li.append(el('button', { type: 'button', className: 'close', textContent: '×', ariaLabel: t('settings.close'), onclick: () => li.remove() }));
  $('notices').append(li);
  while ($('notices').children.length > 2) $('notices').firstChild.remove();
  if (kind !== 'warn') setTimeout(() => li.remove(), 8000);
}

function renderSuggestions(context = lastSuggestions) {
  lastSuggestions = context;
  $('suggestions').replaceChildren(...suggest({ ...context, ai: brain.ready }).map((text) => el('button', { type: 'button', textContent: text })));
  $('suggestions').scrollLeft = 0;
}

function showPlan(actions) {
  $('activity').replaceChildren(...actions.map((a) => el('li', { className: 'pending', textContent: describe(a) })));
}
function showActivity(event) {
  const steps = [...$('activity').children];
  const settle = (from, to) => { for (const s of steps) if (s.className === from) s.className = to; };
  if (event.kind === 'idle') {
    doing = null;
    settle('current', event.aborted ? 'cancelled' : 'done');
    settle('pending', 'cancelled');
    return event.aborted ? renderState() : flashState('done');
  }
  if (event.kind === 'error') return notice(t('error', { error: event.error.message }), { kind: 'warn' });
  const step = steps[event.index];
  if (event.kind === 'skipped') {
    step.className = 'skipped';
    step.textContent = t('skipped', { what: describe(event.action) });
    return;
  }
  settle('current', 'done');
  if (step.className !== 'skipped') step.className = 'current';
  step.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  doing = event.action;
  if (doing.type === 'led') $('face').dataset.led = doing.effect;
  renderState();
}

async function stopAll() {
  request++;
  await runner.stop();
}
/** Düğme ve Esc: süren dinlemeyi de sonucunu kullanmadan bitirir. */
async function stopByHand() {
  dropListening?.();
  const stopped = stopAll();
  flashState('stopped');
  await stopped;
}

async function handle(text) {
  text = text.trim();
  if (!text) return;
  addMessage('user', text);

  if (isStop(text)) {
    const stopped = stopAll();
    flashState('stopped');
    await stopped;
    addMessage('robot', t('stopped'));
    renderSuggestions({ last: text });
    return;
  }

  const id = ++request;
  let plan;
  let aiError = null;
  if (brain.ready) {
    const bubble = addMessage('robot thinking', t('state.thinking'));
    thinking = true;
    renderState();
    try { plan = await brain.plan({ text, history: history.slice(-10), lang: lang() }); }
    catch (error) { aiError = error; }
    finally {
      bubble.remove();
      if (id === request) thinking = false;
      renderState();
    }
  }
  if (id !== request) return;
  let understood = true;
  if (!plan) {
    const raw = offlinePlan(text, lang());
    understood = raw.understood !== false;
    plan = validatePlan(raw);
  }
  if (aiError) notice(t('notice.ai', { error: aiError.message }), { kind: 'warn', action: understood ? undefined : () => handle(text) });
  else if (!understood && brain.direct && !brain.hasKey) notice(t('notice.nokey'), { action: 'key' });

  if (plan.reply) {
    addMessage('robot', plan.reply);
    if (understood && !aiError) history.push({ role: 'user', text }, { role: 'model', text: plan.reply });
  }
  $('face').dataset.mood = plan.mood;
  renderSuggestions({ fromModel: plan.suggestions, actions: plan.actions, understood, last: text });
  if (plan.rejected) notice(t('notice.rejected', { n: plan.rejected }));
  const say = () => { if (plan.reply && $('speak').checked) sound.say(plan.reply, plan.mood); };
  if (runner.driver === simulator && plan.actions.length && bluetooth && !warnedSimulator) {
    warnedSimulator = true;
    notice(t('notice.connect'), { action: 'connect' });
  }
  // Yeni plan eskisini durdurur; adımlar eski plan bitince değişir.
  await runner.run(plan.actions, { onStart: () => { showPlan(plan.actions); say(); } });
}

$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('text').value;
  $('text').value = '';
  handle(text);
});
$('suggestions').addEventListener('click', (e) => { if (e.target.matches('button')) handle(e.target.textContent); });
$('stop').addEventListener('click', stopByHand);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') stopByHand(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
window.addEventListener('pagehide', stopAll);

// --- Mikrofon ---
const startListening = native?.listen ?? (canListen ? listen : null);
let finishListening = null;
let dropListening = null;
function setListening(on) {
  listening = on;
  $('mic').setAttribute('aria-pressed', String(on));
  $('mic').ariaLabel = t(on ? 'mic.stop' : 'mic');
  if (!on) { finishListening = dropListening = null; $('text').value = ''; }
  renderState();
}
async function talk() {
  if (!startListening) return notice(t('mic.unsupported'), { kind: 'warn' });
  if (finishListening) return finishListening();
  voice.stop();
  let dropped = false;
  setListening(true);
  finishListening = startListening({
    lang: langCode(),
    onInterim: (text) => { if (dropped) return; $('text').value = text; if (isStop(text)) stopAll(); },
    onFinal: (text) => { if (!dropped) handle(text); },
    onError: (code) => {
      if (dropped) return;
      const key = `mic.${code}`;
      const known = t(key) !== key;
      notice(known ? t(key) : t('mic.other', { error: code }), { kind: 'warn', action: code === 'no-speech' ? talk : undefined });
    },
    onEnd: () => setListening(false),
  });
  const finish = finishListening;
  dropListening = () => { dropped = true; finish(); };
}
$('mic').addEventListener('click', talk);

// --- Bağlantı ---
function renderConnection(connecting = false) {
  const real = runner.driver === ble;
  document.body.classList.toggle('connected', real);
  $('driver-status').textContent = real ? t('driver.real', { name: ble.name }) : t('driver.sim');
  $('connect').textContent = connecting ? t('connecting') : real ? ble.name : t('connect');
  $('connect').disabled = connecting;
  $('connect').className = `pill ${connecting ? 'connecting' : real ? 'on' : 'primary'}`;
  $('disconnect').hidden = !real;
  const options = real ? ble.characteristics.map((c) => new Option(c.uuid, c.uuid)) : [];
  $('target').replaceChildren(new Option(t(real ? 'lab.choose' : 'lab.first'), ''), ...options);
  $('target').value = real ? ble.target?.uuid ?? '' : '';
  renderCommands();
}

async function connect() {
  if (!bluetooth) return notice(t('notice.nobluetooth'), { kind: 'warn' });
  const extra = $('extra-service').value.trim().toLowerCase();
  if (extra && !UUID.test(extra)) return notice(t('notice.uuid'), { kind: 'warn' });
  renderConnection(true);
  try {
    // requestDevice kullanıcı dokunuşu ister; önce o, sonra durdurma beklenir.
    const stopped = stopAll();
    await ble.connect(extra ? [extra] : [], { showAll: $('show-all').checked });
    await stopped;
    runner.driver = ble;
    const ready = ble.supports('stop');
    notice(t(ready ? 'notice.connected' : 'notice.nostop', { name: ble.name }), { kind: ready ? 'ok' : 'warn', action: ready ? undefined : 'settings' });
  } catch (error) {
    // NotFoundError: kullanıcı pencereyi kapattı ya da bilinen servis yok.
    leaving = false;
    notice(error.name === 'NotFoundError' ? t('notice.notfound') : t('notice.connectfail', { error: error.message }), { kind: 'warn', action: connect });
  } finally { renderConnection(); }
}
$('connect').addEventListener('click', () => (runner.driver === ble ? openSettings() : connect()));
$('disconnect').addEventListener('click', async () => {
  await stopAll();
  leaving = true;
  ble.disconnect();
});

// --- Ayarlar ---
function openSettings() { if (!$('settings').open) $('settings').showModal(); }
$('settings-open').addEventListener('click', openSettings);
$('settings-close').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').close(); });

const voiceKey = () => (lang() === 'tr' ? 'voice' : `voice-${lang()}`);
function renderVoices() {
  const options = lang() === 'tr' ? serverVoices.map((v) => [v, t(`voice.${v}`)]) : [];
  if (native) options.push(['native', t('voice.native')]);
  else {
    options.push(['browser', t('voice.browser')]);
    for (const v of browserVoices(langCode())) options.push([`browser:${v.voiceURI}`, `${t('voice.browser')}: ${v.name}`]);
  }
  $('voice').replaceChildren(...options.map(([value, label]) => new Option(label, value)));
  const choice = saved.get(voiceKey());
  $('voice').value = voice.engine = options.some(([value]) => value === choice) ? choice : options[0][0];
}
function renderBrains() {
  $('brain').replaceChildren(...brain.options.map(({ id, label }) => new Option(id === 'offline' ? t('brain.offline') : label, id)));
  $('brain').value = brain.id;
  $('key-form').hidden = !brain.direct || brain.id !== 'gemini';
  $('key').placeholder = brain.hasKey ? '••••••••' : '';
}
function renderAudio() {
  $('audio-robot').hidden = !canRobotSpeak();
  $('audio-test').hidden = !canRobotSpeak();
  const mode = saved.get('audio-mode-v2', 'mixed');
  for (const input of document.querySelectorAll('[name=audio]')) input.checked = input.value === (mode === 'robot' && !canRobotSpeak() ? 'mixed' : mode);
}

function applyLanguage() {
  document.documentElement.lang = lang();
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.ariaLabel = t(node.dataset.i18nLabel);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  $('version').textContent = t('settings.version', { version: VERSION });
  if (!$('ble-log').dataset.used) $('ble-log').textContent = t('lab.empty');
  if ($('messages').children.length <= 1) {
    $('messages').replaceChildren();
    addMessage('robot', t('greeting'));
  }
  $('notices').replaceChildren();
  $('activity').replaceChildren();
  renderConnection();
  renderVoices();
  renderBrains();
  renderAudio();
  renderSuggestions({});
  renderState();
}
$('language').addEventListener('change', async (e) => {
  await stopAll(); // Süren planın adımları eski dilde kalmasın.
  setLang(e.target.value);
  saved.set('language', lang());
  applyLanguage();
});
$('brain').addEventListener('change', (e) => {
  brain.id = e.target.value;
  saved.set('brain', brain.id);
  renderBrains();
  renderSuggestions();
});
$('key-form').addEventListener('submit', (e) => {
  e.preventDefault();
  brain.setKey($('key').value.trim());
  $('key').value = '';
  renderBrains();
  renderSuggestions();
  $('settings').close();
  notice(t('set.key.saved'), { kind: 'ok' });
});
$('speak').checked = saved.get('speak', '1') === '1';
$('speak').addEventListener('change', (e) => { saved.set('speak', e.target.checked ? '1' : '0'); if (!e.target.checked) voice.stop(); });
$('voice').addEventListener('change', (e) => { voice.engine = e.target.value; saved.set(voiceKey(), voice.engine); });
$('voice-test').addEventListener('click', () => voice.say(t('voice.sample'), langCode()));
globalThis.speechSynthesis?.addEventListener('voiceschanged', renderVoices);
for (const input of document.querySelectorAll('[name=audio]')) input.addEventListener('change', () => saved.set('audio-mode-v2', input.value));
$('turn-seconds').value = runner.turnSeconds;
$('turn-seconds').addEventListener('change', (e) => {
  const v = Math.min(10, Math.max(0.5, Number(e.target.value) || DEFAULT_TURN_SECONDS));
  e.target.value = v;
  runner.turnSeconds = v;
  saved.set('turn-seconds', v);
});
$('turn-test').addEventListener('click', () => {
  const actions = [{ type: 'spin', direction: 'right', turns: 1 }];
  request++;
  runner.run(actions, { onStart: () => showPlan(actions) });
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
    if (motion && !profile.frames('stop')) throw new Error(t('stop'));
    await ble.transmit(id);
    if (motion) {
      await sleep(800);
      await ble.transmit('stop');
    }
  } catch (error) { logBle(t('error', { error: error.message })); }
}

function commandLabel(id) {
  const motion = id.match(/^(\w+)([12])$/);
  return motion ? `${t(`move.${motion[1]}`)} ${motion[2]}` : id === 'stop' ? t('stop') : t(id.replace('_', '.'));
}
function renderCommands() {
  const connected = runner.driver === ble;
  $('commands').replaceChildren(...COMMANDS.map(({ id }) => {
    const label = commandLabel(id);
    const hex = el('input', { type: 'text', value: profile.entries[id].hex, spellcheck: false, ariaLabel: `${label}: ${t('lab.bytes')}` });
    const test = el('button', { type: 'button', textContent: t('lab.try'), disabled: !connected, ariaLabel: `${t('lab.try')}: ${label}` });
    const ok = el('input', { type: 'checkbox', checked: profile.isVerified(id), ariaLabel: `${t('lab.worked')}: ${label}` });
    hex.addEventListener('input', () => { profile.setHex(id, hex.value); ok.checked = false; });
    test.addEventListener('click', () => tryCommand(id));
    ok.addEventListener('change', () => { profile.setVerified(id, ok.checked); ok.checked = profile.isVerified(id); });
    const row = el('tr', {}, ...[label, hex, test, ok].map((cell) => el('td', {}, cell)));
    row.dataset.command = id;
    return row;
  }));
}
$('audio-test').addEventListener('click', async () => {
  if (!ble.canPlayAudio) return logBle(t('lab.connectfirst'));
  await stopAll();
  robotAudio.say(t('voice.sample'));
});
$('target').addEventListener('change', (e) => ble.selectTarget(e.target.value));

// --- Başlangıç ---
setLang(saved.get('language', 'tr'));
$('language').replaceChildren(...Object.entries(LANGUAGES).map(([id, { name }]) => new Option(name, id)));
$('language').value = lang();
startView(simulator, { arena: $('arena') });
try { serverVoices = (await brain.load(saved.get('brain'))).voices; }
catch { brain.options = [{ id: 'offline' }]; }
applyLanguage();
if (brain.direct && !brain.hasKey) notice(t('notice.nokey'), { action: 'key' });

// e2e kontrolü için salt okunur bakış.
window.__cyberTalk = { voice, simulator, runner, player, knownServices: KNOWN_SERVICES };
