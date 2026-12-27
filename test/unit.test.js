import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decodeAdpcm, encodeAdpcm } from '../public/js/adpcm.js';
import { LIMITS, MOODS, validatePlan } from '../public/js/actions.js';
import { AUDIO_CHARACTERISTIC, BleDriver, KNOWN_SERVICES, LED_CHARACTERISTIC, LED_FRAME_MS, MOTOR_CHARACTERISTIC } from '../public/js/ble.js';
import { LANGUAGES, setLang, suggest } from '../public/js/i18n.js';
import { createBluetooth, createListen } from '../public/js/native.js';
import { MOOD_BEEPS, SONGS } from '../public/js/player.js';
import { isStop, offlinePlan } from '../public/js/offline.js';
import { Profile, parseHex } from '../public/js/profile.js';
import { RobotAudio, clarify, renderNotes, wavToPcm } from '../public/js/robot-audio.js';
import { Runner } from '../public/js/runner.js';
import { SimulatorDriver } from '../public/js/simulator.js';
import { VERSION } from '../public/js/version.js';
import { availableVoices, synthesize } from '../server/tts.js';
import { createClaude } from '../server/claude.js';
import { createGemini } from '../public/js/gemini.js';
import { createApp, loadBrains } from '../server/server.js';

const silent = () => ({ play: async () => {}, effect: async () => {}, stop() {} });
const instant = async () => {};

test('plan: bilinmeyen eylem reddedilir, süreler sınırlanır', () => {
  const p = validatePlan({ reply: 'x', actions: [
    { type: 'raw', hex: 'ff' }, { type: 'move', direction: 'up' },
    { type: 'move', direction: 'forward', seconds: 9999, speed: 7 },
    { type: 'spin', turns: NaN }, null,
  ] });
  assert.equal(p.rejected, 3);
  assert.deepEqual(p.actions, [
    { type: 'move', direction: 'forward', speed: 1, seconds: LIMITS.moveSeconds },
    { type: 'spin', direction: 'right', turns: 1 },
  ]);
  assert.equal(validatePlan({ actions: Array(50).fill({ type: 'dance' }) }).actions.length, LIMITS.actions);
  assert.deepEqual(validatePlan(null), { reply: '', mood: 'happy', suggestions: [], actions: [], rejected: 0 });
});

test('çevrimdışı Türkçe komutlar', () => {
  const cases = [
    ['Etrafında dön', [{ type: 'spin', direction: 'right', turns: 1 }]],
    ['etrafında iki tur dön', [{ type: 'spin', direction: 'right', turns: 2 }]],
    ['Etrafında dön ve ışıkları yak', [{ type: 'spin', direction: 'right', turns: 1 }, { type: 'led', effect: 'on' }]],
    ['IŞIKLARI SÖNDÜR', [{ type: 'led', effect: 'off' }]],
    ['gözlerin yanıp sönsün', [{ type: 'led', effect: 'blink' }]],
    ['ledleri sırayla yak', [{ type: 'led', effect: 'alternate' }]],
    ['3 saniye hızlı ileri git sonra sola dön', [{ type: 'move', direction: 'forward', speed: 2, seconds: 3 }, { type: 'spin', direction: 'left', turns: 0.25 }]],
    ['1,5 saniye geri git', [{ type: 'move', direction: 'backward', speed: 1, seconds: 1.5 }]],
    ['müzik çal', [{ type: 'music', song: 'nese' }]],
    ['dans et', [{ type: 'dance' }]],
    ['bugün hava nasıl', []],
  ];
  for (const [text, expected] of cases) assert.deepEqual(offlinePlan(text).actions, expected, text);
});

test('dur algısı', () => {
  for (const t of ['dur', 'Dur!', 'müziği durdur', 'DUR artık']) assert.equal(isStop(t), true, t);
  for (const t of ['durma', 'ileri git sonra dur', 'durum nedir', '']) assert.equal(isStop(t), false, t);
});

test('runner: her hareket dur ile biter', async () => {
  const driver = new SimulatorDriver();
  await new Runner({ driver, player: silent(), wait: instant }).run([
    { type: 'move', direction: 'forward', speed: 2, seconds: 1 }, { type: 'dance' },
  ]);
  const moves = driver.sent.map((c, i) => [c, i]).filter(([c]) => /[12]$/.test(c));
  assert.equal(moves.length, 7);
  for (const [, i] of moves) assert.equal(driver.sent[i + 1], 'stop');
});

test('runner: durdurulunca kalan eylemler çalışmaz', async () => {
  const driver = new SimulatorDriver();
  const runner = new Runner({ driver, player: silent() });
  const done = runner.run([{ type: 'move', direction: 'forward', speed: 1, seconds: 10 }, { type: 'led', effect: 'on' }]);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(driver.state.motion, 'forward');
  await runner.stop();
  await done;
  assert.equal(driver.state.motion, null);
  assert.ok(!driver.sent.includes('led_on'));
});

test('runner: aynı anda gelen planlardan yalnız sonuncusu çalışır', async () => {
  const driver = new SimulatorDriver();
  const runner = new Runner({ driver, player: silent(), wait: instant });
  await Promise.all([
    runner.run([{ type: 'led', effect: 'on' }]),
    runner.run([{ type: 'led', effect: 'blink' }]),
    runner.run([{ type: 'led', effect: 'alternate' }]),
  ]);
  assert.deepEqual(driver.sent.filter((c) => c.startsWith('led')), ['led_alternate']);
});

test('runner: dur komutu bilinmiyorsa hareket başlamaz', async () => {
  const sent = []; const events = [];
  const driver = { supports: (c) => c !== 'stop', send: async (c) => { sent.push(c); } };
  await new Runner({ driver, player: silent(), wait: instant, onEvent: (e) => events.push(e.kind) })
    .run([{ type: 'move', direction: 'forward', speed: 1, seconds: 1 }]);
  assert.deepEqual(sent, []);
  assert.ok(events.includes('skipped'));
});

test('profil: hazır komutlar açık gelir, bayt değişince kapanır', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const p = new Profile(storage);
  assert.ok(Object.keys(p.entries).every((id) => p.isVerified(id)));
  p.setVerified('led_on', false);
  assert.equal(new Profile(storage).isVerified('led_on'), false, 'kullanıcının kapattığı komut kapalı kalır');
  p.setHex('stop', '5801');
  assert.equal(p.isVerified('stop'), false);
  for (const [id, hex] of [['led_on', ''], ['stop', '00/01']]) {
    p.setHex(id, hex);
    p.setVerified(id, true);
    assert.equal(p.isVerified(id), false, `${id} "${hex}" doğrulanamaz`);
  }
});

test('profil: eski kayıtta değişmemiş baytlar açılır, değiştirilenler korunur', () => {
  const old = JSON.stringify({ stop: { hex: '000000000000', verified: false }, left1: { hex: '028000018000', verified: true }, right1: { hex: 'ff', verified: false } });
  const p = new Profile({ getItem: (k) => (k.endsWith('v2') ? old : null), setItem() {} });
  assert.equal(p.isVerified('stop'), true);
  assert.deepEqual(p.entries.left1, { hex: '028000018000', verified: true });
  assert.equal(p.isVerified('right1'), false);
});

test('hex ayrıştırma', () => {
  assert.deepEqual([...parseHex('0x58 01:ff')], [0x58, 1, 255]);
  for (const bad of ['', '5', 'zz', '00'.repeat(21)]) assert.equal(parseHex(bad), null);
});

test('BLE: yalnız doğrulanmış baytlar yazılır, FEBA istenmez', async () => {
  const writes = []; let options;
  const leds = [];
  const fake = (uuid, log) => ({ uuid, properties: { writeWithoutResponse: true }, writeValueWithoutResponse: async (b) => { log.push([...b]); } });
  const chars = [fake(LED_CHARACTERISTIC, leds), fake(MOTOR_CHARACTERISTIC, writes)];
  const gatt = { connected: false, disconnect() { this.connected = false; },
    async connect() { this.connected = true; return { getPrimaryServices: async () => [{ uuid: 's', getCharacteristics: async () => chars }] }; } };
  const profile = new Profile(null);
  const ble = new BleDriver({ profile, bluetooth: { requestDevice: async (o) => { options = o; return { name: 'CT', gatt, addEventListener() {} }; } } });
  profile.setVerified('forward1', false);
  await ble.connect();
  assert.deepEqual(options.filters, [{ namePrefix: 'XAuRobot' }]);
  assert.equal(ble.supports('forward1'), false);
  await assert.rejects(ble.send('forward1'), /Doğrulanmamış/);
  profile.setVerified('forward1', true);
  await ble.send('forward1');
  assert.deepEqual(writes, [[1, 0x80, 0, 1, 0x80, 0]]);
  profile.setVerified('led_alternate', true);
  profile.setVerified('led_off', true);
  await ble.send('led_alternate');
  await new Promise((r) => setTimeout(r, LED_FRAME_MS * 2.5));
  assert.deepEqual(leds, [[1], [2], [1]], 'kareler LED kanalında döner');
  await ble.send('led_off');
  await new Promise((r) => setTimeout(r, LED_FRAME_MS * 1.5));
  assert.deepEqual(leds.at(-1), [0]);
  assert.equal(leds.length, 4, 'kapatınca döngü biter');
  assert.equal(writes.length, 1, 'LED baytı motor kanalına gitmez');
  assert.ok(!options.optionalServices.some((u) => u.includes('feba')));
  assert.ok(KNOWN_SERVICES.includes('ab210776-333a-666b-2018-bdc2924135c0'));
  await ble.connect([], { showAll: true });
  assert.equal(options.acceptAllDevices, true);
  assert.equal(options.filters, undefined);
});

test('Gemini: istek biçimi, plan temizliği ve hata', async () => {
  let call;
  const reply = (body, ok = true) => async (url, init) => { call = { url, init }; return { ok, status: ok ? 200 : 429, json: async () => body }; };
  const good = { candidates: [{ content: { parts: [{ text: 'düşünce', thought: true }, { text: '{"reply":"Olur","actions":[{"type":"hack"},{"type":"dance"}]}' }] } }] };
  const plan = await createGemini({ apiKey: 'gizli', model: 'm', fetch: reply(good) })({ text: 'dans', history: [] });
  assert.deepEqual(plan, { reply: 'Olur', mood: 'happy', suggestions: [], actions: [{ type: 'dance' }], rejected: 1 });
  assert.ok(!call.url.includes('gizli'));
  assert.equal(call.init.headers['x-goog-api-key'], 'gizli');
  await assert.rejects(createGemini({ apiKey: 'gizli', fetch: reply({ error: { status: 'RESOURCE_EXHAUSTED' } }, false) })({ text: 'x', history: [] }),
    (e) => e.message === 'Gemini 429 RESOURCE_EXHAUSTED');
  await assert.rejects(createGemini({ apiKey: 'k', fetch: reply({}) })({ text: 'x', history: [] }), /geçerli bir plan/);
});

test('sunucu: kaynak, adres, boyut ve dosya sınırları', async (t) => {
  const { request } = await import('node:http');
  const app = createApp({ brains: { m: { label: 'm', plan: async () => ({ reply: 'ok', actions: [] }) } }, tts: async () => Buffer.from('x'), voices: ['yelda'] });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const { port } = app.address();
  const origin = `http://127.0.0.1:${port}`;
  const send = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end(body);
  });
  const post = (headers, body) => send('/api/chat', { method: 'POST', headers, body });
  assert.equal(await post({ origin }, '{"text":"selam"}'), 200);
  assert.equal(await post({ origin: 'https://kotu.example' }, '{"text":"selam"}'), 403);
  assert.equal(await post({}, '{"text":"selam"}'), 403);
  assert.equal(await send('/', { headers: { host: 'kotu.example' } }), 403);
  assert.equal(await post({ origin }, '{bozuk'), 400);
  assert.equal(await post({ origin }, JSON.stringify({ text: 'x'.repeat(20000) })), 413);
  const tts = (body, h = { origin }) => send('/api/tts', { method: 'POST', headers: h, body: JSON.stringify(body) });
  assert.equal(await tts({ text: 'selam', rate: 4000 }), 200);
  assert.equal(await tts({ text: 'selam', rate: 44100 }), 400);
  assert.equal(await tts({ text: 'selam', voice: 'piper' }), 501);
  assert.equal(await tts({ text: 'selam' }, {}), 403);
  assert.equal(await send('/..%2f.env.example'), 404);
  assert.equal(await send('/%E0%A4%A'), 400);
  assert.equal(await send('/'), 200);
});

test('Claude: araçsız çalışır, metin argümana girmez, plan temizlenir', async () => {
  let call;
  const run = (out) => async (args, input) => { call = { args, input }; return out; };
  const history = [{ role: 'user', text: 'selam' }, { role: 'model', text: 'Merhaba' }];
  const ok = JSON.stringify({ is_error: false, structured_output: { reply: 'Olur', actions: [{ type: 'dance' }, { type: 'hack' }] } });
  assert.deepEqual(await createClaude({ run: run(ok) })({ text: '--dans $(x)', history }), { reply: 'Olur', mood: 'happy', suggestions: [], actions: [{ type: 'dance' }], rejected: 1 });
  assert.equal(call.args[call.args.indexOf('--tools') + 1], '');
  for (const flag of ['--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands']) assert.ok(call.args.includes(flag), flag);
  assert.ok(!call.args.some((a) => a.includes('--dans')));
  assert.deepEqual(JSON.parse(call.input.slice(call.input.indexOf('{'))), { history: [{ from: 'user', text: 'selam' }, { from: 'robot', text: 'Merhaba' }], message: '--dans $(x)' });
  await assert.rejects(createClaude({ run: run('bozuk') })({ text: 'x', history: [] }), /geçerli bir plan/);
  await assert.rejects(createClaude({ run: run('{"is_error":true}') })({ text: 'x', history: [] }), /geçerli bir plan/);
});

test('sürüm: arayüz package.json ile aynı, CHANGELOG içinde kaydı var', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.equal(VERSION, JSON.parse(read('package.json')).version);
  assert.ok(read('CHANGELOG.md').includes(`## ${VERSION} (`), `CHANGELOG.md içinde ${VERSION} yok`);
});

test('beyin seçimi: hepsi listelenir, BRAIN varsayılanı seçer', () => {
  assert.deepEqual(Object.keys(loadBrains({}).brains), ['claude']);
  assert.equal(loadBrains({}).defaultBrain, 'claude');
  const both = loadBrains({ BRAIN: 'gemini', GEMINI_API_KEY: 'k' });
  assert.deepEqual([Object.keys(both.brains), both.defaultBrain], [['claude', 'gemini'], 'gemini']);
  assert.ok(!both.brains.gemini.label.includes('(k)'));
  assert.throws(() => loadBrains({ BRAIN: 'gemini' }), /GEMINI_API_KEY/);
  assert.throws(() => loadBrains({ BRAIN: 'x' }), /Bilinmeyen/);
});

test('diller: anahtarlar aynı, hazır önerilerin hepsi çevrimdışı anlaşılır', () => {
  const keys = (id) => Object.keys(LANGUAGES[id].texts).sort();
  assert.deepEqual(keys('en'), keys('tr'));
  for (const id of Object.keys(LANGUAGES)) {
    setLang(id);
    for (const context of [{}, { understood: false }, { actions: [{ type: 'move' }] }, { actions: [{ type: 'led' }] }, { actions: [{ type: 'music' }] }]) {
      const list = suggest(context);
      assert.equal(list.length, 4);
      for (const s of list) assert.notEqual(offlinePlan(s, id).understood, false, `${id}: ${s}`);
    }
    assert.equal(suggest({ fromModel: ['A'], ai: true })[0], 'A');
    assert.ok(!suggest({ last: suggest()[0] }).includes(suggest()[0]));
  }
  setLang('tr');
});

test('çevrimdışı İngilizce komutlar ve her dilde "stop"', () => {
  const plan = (s) => offlinePlan(s, 'en').actions;
  assert.deepEqual(plan('Spin around two times and turn on the lights'), [{ type: 'spin', direction: 'right', turns: 2 }, { type: 'led', effect: 'on' }]);
  assert.deepEqual(plan('Turn left then go forward fast for 3 seconds'), [{ type: 'spin', direction: 'left', turns: 0.25 }, { type: 'move', direction: 'forward', speed: 2, seconds: 3 }]);
  assert.deepEqual(plan('Turn off the lights'), [{ type: 'led', effect: 'off' }]);
  assert.ok(isStop('Stop!') && isStop('dur'));
  assert.ok(!isStop('go forward and then stop'));
});

test('telefon Bluetooth uyarlaması: baytlar hex gider, kopma bildirilir', async () => {
  const calls = [];
  const listeners = {};
  const ids = { service: KNOWN_SERVICES[0] };
  const plugin = {
    initialize: async () => {}, isEnabled: async () => ({ value: true }), setDisplayStrings: async () => {},
    requestDevice: async (o) => { calls.push(['request', o.namePrefix]); return { deviceId: 'd', name: 'XAuRobot' }; },
    addListener: async (name, fn) => { listeners[name] = fn; return { remove() { delete listeners[name]; } }; },
    connect: async () => {}, disconnect: async () => {}, startNotifications: async () => {},
    getServices: async () => ({ services: [{ uuid: ids.service, characteristics: [
      { uuid: MOTOR_CHARACTERISTIC, properties: { writeWithoutResponse: true } }, { uuid: 'n', properties: { notify: true } }] }, { uuid: 'bilinmeyen', characteristics: [] }] }),
    writeWithoutResponse: async (o) => { calls.push([o.characteristic, o.value]); },
  };
  const log = [];
  let lost = 0;
  const ble = new BleDriver({ bluetooth: createBluetooth(plugin), profile: new Profile(null), onLog: (l) => log.push(l), onDisconnect: () => { lost++; } });
  await ble.connect();
  await ble.send('forward1');
  assert.deepEqual(calls, [['request', 'XAuRobot'], [MOTOR_CHARACTERISTIC, '018000018000']]);
  listeners[`notification|d|${ids.service}|n`]({ value: '0a ff' });
  assert.match(log.at(-1), /0aff$/);
  listeners['disconnected|d']();
  assert.deepEqual([lost, ble.connected, Object.keys(listeners)], [1, false, []]);
});

test('telefon konuşma tanıma: son metin bir kez gider, izin reddi bildirilir', async () => {
  const run = (speechRecognition, drive) => new Promise((resolve) => {
    const on = {};
    const got = [];
    const plugin = {
      requestPermissions: async () => ({ speechRecognition }),
      addListener: async (name, fn) => { on[name] = fn; return { remove() {} }; },
      start: async () => drive(on), stop: async () => {},
    };
    createListen(plugin)({ lang: 'tr-TR', onInterim: (s) => got.push(['ara', s]), onFinal: (s) => got.push(['son', s]), onError: (e) => got.push(['hata', e]), onEnd: () => resolve(got) });
  });
  assert.deepEqual(await run('granted', (on) => { on.partialResults({ matches: ['dans'] }); on.listeningState({ status: 'stopped' }); on.partialResults({ matches: ['dans et'] }); }),
    [['ara', 'dans'], ['ara', 'dans et'], ['son', 'dans et']]);
  assert.deepEqual(await run('denied'), [['hata', 'not-allowed']]);
});

test('ADPCM: sıkıştırılan ses geri açılınca aslına benzer', () => {
  const pcm = Int16Array.from({ length: 4000 }, (_, i) => 9000 * Math.sin(i / 6) + 4000 * Math.sin(i / 17));
  for (const lowFirst of [true, false]) {
    const bytes = encodeAdpcm(pcm, lowFirst);
    assert.equal(bytes.length, 2000);
    const back = decodeAdpcm(bytes, lowFirst);
    let signal = 0; let noise = 0;
    pcm.forEach((v, i) => { signal += v * v; noise += (v - back[i]) ** 2; });
    const snr = 10 * Math.log10(signal / noise);
    assert.ok(snr > 20, `SNR ${snr.toFixed(1)} dB`);
  }
  assert.notDeepEqual(encodeAdpcm(pcm, true), encodeAdpcm(pcm, false));
  assert.ok(renderNotes({ bpm: 60, notes: [[69, 1]] }, 4000).length === 4000);
});

async function audioRobot() {
  const log = [];
  const fake = (uuid, name) => ({ uuid, properties: { writeWithoutResponse: true }, writeValueWithoutResponse: async (b) => { log.push([name, ...b]); } });
  const chars = [fake(LED_CHARACTERISTIC, 'led'), fake(MOTOR_CHARACTERISTIC, 'motor'), fake(AUDIO_CHARACTERISTIC, 'ses')];
  const gatt = { connected: false, disconnect() {}, async connect() { this.connected = true; return { getPrimaryServices: async () => [{ uuid: 's', getCharacteristics: async () => chars }] }; } };
  const ble = new BleDriver({ profile: new Profile(null), bluetooth: { requestDevice: async () => ({ name: 'CT', gatt, addEventListener() {} }) } });
  await ble.connect();
  return { ble, log };
}

test('robot sesi: 0x14, 20 baytlık paketler, 0x10; ışık sesle birlikte yanar', async () => {
  const { ble, log } = await audioRobot();
  const start = performance.now();
  const done = ble.playAudio(new Uint8Array(1010).fill(7), 8000);
  await new Promise((r) => setTimeout(r, 150));
  await ble.send('led_on');
  await done;
  const audio = log.filter(([n]) => n === 'ses');
  assert.equal(audio.length, 51);
  assert.ok(audio.every((p) => p.length === 21));
  assert.deepEqual(log[0], ['led', 0x14]);
  assert.deepEqual(log.slice(-2), [['led', 0x10], ['led', 3]]);
  assert.deepEqual(log.filter(([n]) => n === 'led').map((p) => p[1]), [0x14, 0x17, 0x10, 3], 'LED bitleri ses kipini bozmaz');
  assert.ok(performance.now() - start > 240, 'gerçek zamanlı gönderilir');
});

test('robot sesi: durdurunca kuyruk boşalır, motor dur komutu beklemez', async () => {
  const { ble, log } = await audioRobot();
  const audio = new RobotAudio({ ble, speech: async () => new Int16Array(80000) });
  const all = Promise.all([audio.say('uzun'), audio.play('nese')]);
  while (log.filter(([k]) => k === 'ses').length < 8) await new Promise((r) => setTimeout(r, 5));
  const t = performance.now();
  audio.stop();
  await ble.send('stop');
  assert.ok(performance.now() - t < 50);
  await all;
  const n = log.filter(([k]) => k === 'ses').length;
  assert.ok(n > 5 && n < 60, `${n} paket`);
  assert.equal(log.filter((p) => p[0] === 'led' && p[1] === 0x14).length, 1, 'sıradaki şarkı başlamaz');
  assert.deepEqual(log.at(-1), ['led', 0]);
});

test('robot sesi: zamanlayıcı takılsa da paketler yığılmaz', async () => {
  const { ble, log } = await audioRobot();
  const times = [];
  const push = log.push.bind(log);
  log.push = (p) => { if (p[0] === 'ses') times.push(performance.now()); return push(p); };
  const done = ble.playAudio(new Uint8Array(1200), 4000);
  setTimeout(() => { const t = performance.now(); while (performance.now() - t < 80); }, 250);
  await done;
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  assert.equal(times.length, 60);
  assert.ok(Math.max(...gaps) > 60, 'takılma gerçekleşti');
  assert.ok(Math.min(...gaps) > 4.5, `en kısa aralık ${Math.min(...gaps).toFixed(1)} ms`);
});

const power = (x, f, rate) => Math.hypot(...[Math.sin, Math.cos].map((fn) => x.reduce((sum, v, i) => sum + v * fn((2 * Math.PI * f * i) / rate), 0)));

test('netleştirme hoparlörün çınladığı 850 Hz\'i bastırır, sınırı aşmaz', () => {
  const tone = (f) => clarify(Int16Array.from({ length: 4000 }, (_, i) => 6000 * (Math.sin((2 * Math.PI * f * i) / 4000) + Math.sin((2 * Math.PI * 1500 * i) / 4000))), 4000);
  const relative = (f) => { const out = tone(f); return 20 * Math.log10(power(out, f, 4000) / power(out, 1500, 4000)); };
  assert.ok(relative(850) < -8, `850 Hz ${relative(850).toFixed(1)} dB`);
  assert.ok(relative(500) > 8, `500 Hz ${relative(500).toFixed(1)} dB`);
  assert.ok(relative(150) < -30);
  assert.ok(tone(850).every((v) => Math.abs(v) <= 26000));
});

test('şarkı notaları hoparlörün güçlü aralığına taşınır, efektler örnekleme sınırına sığar', () => {
  const strongest = (pcm) => {
    let best = [0, 0];
    for (let f = 200; f < 1950; f += 5) { const p = power(pcm, f, 3910); if (p > best[1]) best = [f, p]; }
    return best[0];
  };
  for (const [name, { bpm, notes }] of Object.entries(SONGS)) {
    const top = Math.max(...notes.map(([m]) => m));
    for (const midi of new Set(notes.map(([m]) => m))) {
      const pcm = renderNotes({ bpm, notes: [[top, 1], [midi, 1]] }, 3910);
      const f = strongest(pcm.slice(pcm.length / 2));
      assert.ok(f >= 485 && f <= 940, `${name} ${midi}: ${f} Hz`);
    }
  }
  assert.ok(Math.abs(strongest(renderNotes({ bpm: 60, notes: [[96, 1]] }, 3910, { effect: true })) - 1046.5) < 6);
});

for (const voice of ['yelda', 'piper']) {
  test(`Türkçe ses üretilir: ${voice}`, { skip: !availableVoices().includes(voice) }, async () => {
    const wav = await synthesize('-v Merhaba [[rate 1]]', { voice });
    const pcm = wavToPcm(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength));
    assert.ok(pcm.length > 10000 && pcm.length < 200000, `${pcm.length} örnek`);
    assert.ok(Math.max(...pcm) > 10000);
  });
}

test('duygu bipleri: bilinmeyen duygu mutlu sayılır, kısa ve robotun aralığında', () => {
  assert.equal(validatePlan({ mood: 'öfke' }).mood, 'happy');
  assert.equal(validatePlan({ mood: 'sad' }).mood, 'sad');
  for (const mood of MOODS) {
    const { notes, bpm } = MOOD_BEEPS[mood];
    assert.ok(notes.every(([m]) => m >= 74 && m <= 84), mood);
    assert.ok(renderNotes({ notes, bpm }, 3910, { effect: true }).length < 3910, `${mood} 1 sn altında`);
  }
});
