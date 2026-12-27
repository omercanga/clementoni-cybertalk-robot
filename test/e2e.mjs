// Kritik akışları gerçek Chrome'da sınar. Robot ve Gemini SAHTEDİR.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createGemini } from '../public/js/gemini.js';
import { createApp } from '../server/server.js';

const OUT = new URL('../evidence/latest/', import.meta.url).pathname;
await mkdir(OUT, { recursive: true });

const listen = (app) => new Promise((r) => app.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${app.address().port}/`)));
const offlineApp = createApp();
const answers = {
  'Bana sürpriz yap': { reply: 'İşte sürprizim!', suggestions: ['Bir daha yap'], actions: [{ type: 'led', effect: 'alternate' }, { type: 'spin', direction: 'left', turns: 0.5 }] },
};
const fakeGemini = async (_url, init) => {
  const text = JSON.parse(init.body).contents.at(-1).parts[0].text;
  if (!answers[text]) return { ok: false, status: 429, json: async () => ({ error: { status: 'RESOURCE_EXHAUSTED' } }) };
  return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(answers[text]) }] } }] }) };
};
const geminiApp = createApp({ brains: { gemini: { label: 'sahte-gemini', plan: createGemini({ apiKey: 'test', fetch: fakeGemini }) } } });
const offlineUrl = await listen(offlineApp);
const geminiUrl = await listen(geminiApp);

const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
let failed = 0;

const parallel = [];
// Akışlar ayrı tarayıcı bağlamlarında, birbirinden bağımsız çalışır.
const check = (...args) => { parallel.push(() => runCheck(...args)); };

async function runCheck(name, url, fn, { viewport = { width: 1280, height: 800 }, init } = {}) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('502')) errors.push(m.text()); });
  try {
    if (init) await page.addInitScript(init);
    await page.goto(url);
    await page.waitForFunction(() => window.__cyberTalk);
    const detail = await fn(page);
    assert.deepEqual(errors, [], 'konsol hatası');
    console.log(`✔ ${name}${detail ? ` (${detail})` : ''}`);
  } catch (error) {
    failed++;
    console.log(`✖ ${name}\n  ${error.message}`);
    await page.screenshot({ path: `${OUT}hata-${name.replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)}.png` }).catch(() => {});
  } finally { await page.close(); }
}
const say = async (page, text) => { await page.fill('#text', text); await page.click('#composer [type=submit]'); };
const state = (page) => page.evaluate(() => ({ ...window.__cyberTalk.simulator.state }));
const idle = (page) => page.waitForFunction(() => !window.__cyberTalk.runner.running && document.querySelector('#activity li'));

check('etrafında dön ve ışıkları yak: tam tur ±25°, LED yanık', offlineUrl, async (page) => {
  await say(page, 'Etrafında dön ve ışıkları yak');
  await idle(page);
  const s = await state(page);
  assert.ok(Math.abs(s.turned - 360) <= 25, `dönüş ${s.turned}°`);
  assert.equal(s.led, 'on');
  assert.equal(s.motion, null);
  assert.equal(await page.locator('#activity .done').count(), 2, 'iki adım da bitti görünmeli');
  assert.equal(await page.locator('#suggestions button').count(), 4, 'öneriler hep görünür');
  assert.equal(await page.isVisible('#notices .info button'), true, 'bağlan önerisi');
  await page.screenshot({ path: `${OUT}simulator.png` });
  return `${s.turned.toFixed(0)}°`;
});

const fakeBluetooth = () => {
  window.writes = [];
  const ch = { uuid: 'ab210776-333a-666b-2018-bdc2924135c1', properties: { writeWithoutResponse: true },
    writeValueWithoutResponse: async (b) => { window.writes.push(Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')); } };
  const led = { ...ch, uuid: 'ab210776-333a-666b-2018-bdc2924135c2' };
  window.audio = 0;
  const speaker = { ...ch, uuid: 'ab210776-333a-666b-2018-bdc2924135a3', writeValueWithoutResponse: async () => { window.audio++; } };
  const device = new EventTarget();
  device.name = 'XAuRobot (Sahte)';
  device.gatt = { connected: false,
    async connect() { this.connected = true; return { getPrimaryServices: async () => [{ uuid: 'ab210776-333a-666b-2018-bdc2924135c0', getCharacteristics: async () => [ch, led, speaker] }] }; },
    disconnect() { this.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')); } };
  window.device = device;
  Object.defineProperty(Navigator.prototype, 'bluetooth', { configurable: true, get: () => ({ requestDevice: async () => device }) });
};

// Süre ölçtüğü için diğerleriyle yarışmadan, tek başına çalışır.
await runCheck('müzik çalar ve "dur" 300 ms içinde her şeyi keser', offlineUrl, async (page) => {
  await say(page, 'müzik çal ve 9 saniye ileri git');
  await page.waitForFunction(() => window.__cyberTalk.simulator.state.motion === 'forward' && window.__cyberTalk.player.playing);
  const ms = await page.evaluate(async () => {
    const { simulator, player } = window.__cyberTalk;
    document.getElementById('text').value = 'dur';
    const t = performance.now();
    document.getElementById('composer').requestSubmit();
    while (simulator.state.motion || player.playing) await new Promise((r) => setTimeout(r, 1));
    return performance.now() - t;
  });
  assert.ok(ms < 300, `${ms} ms`);
  return `${ms.toFixed(1)} ms`;
});

check('cevap robotun hoparlörüne gider, "dur" keser, bilgisayar seçilebilir (sahte robot, gerçek Mac sesi)', offlineUrl, async (page) => {
  await page.click('#connect');
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.includes('Sahte'));
  await page.click('#settings-open');
  await page.check('[name=audio][value=computer]');
  await page.click('#settings-close');
  await say(page, 'ışıkları yak');
  await idle(page);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.audio), 0, 'bilgisayar seçiliyken robota ses gitmez');
  await page.click('#settings-open');
  await page.check('[name=audio][value=mixed]');
  await page.click('#settings-close');
  await say(page, 'gözlerini kapat');
  await idle(page);
  await page.waitForTimeout(300);
  await page.waitForFunction(() => window.audio > 5 && window.writes.at(-2) === '10');
  assert.ok(await page.evaluate(() => window.audio) < 100, 'karma kipte robota yalnız kısa bip gider');
  await page.waitForFunction(() => window.__cyberTalk.voice.engine === 'browser' || window.__cyberTalk.voice.speaking);
  await page.evaluate(() => { window.audio = 0; });
  await page.click('#settings-open');
  await page.screenshot({ path: `${OUT}ses.png` });
  await page.click('#settings-close');
  await say(page, 'müzik çal');
  await page.waitForFunction(() => window.audio > 40 && window.writes.includes('14'));
  await say(page, 'dur');
  await page.waitForFunction(() => window.writes.at(-2) === '10');
  const n = await page.evaluate(() => window.audio);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.audio), n, 'durdurduktan sonra paket gitmez');

  await page.click('#settings-open');
  await page.check('[name=audio][value=robot]');
  await page.click('#settings-close');
  await say(page, 'gözlerini kapat');
  await page.waitForFunction((before) => window.audio > before + 100, n);
}, { init: fakeBluetooth });

check('yeni şarkı eskisini keser', offlineUrl, async (page) => {
  const voices = await page.evaluate(() => {
    const { player } = window.__cyberTalk;
    player.play('nese'); player.play('robot');
    const n = player.voices;
    player.stop();
    return [n, player.voices];
  });
  assert.deepEqual(voices, [1, 0]);
});

check('Esc tuşu hareketi keser', offlineUrl, async (page) => {
  await say(page, '9 saniye ileri git');
  await page.waitForFunction(() => window.__cyberTalk.simulator.state.motion);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__cyberTalk.simulator.state.motion, null, { timeout: 300 });
});

check('Gemini planı uygulanır (sahte Gemini)', geminiUrl, async (page) => {
  await say(page, 'Bana sürpriz yap');
  await idle(page);
  const s = await state(page);
  assert.equal(s.led, 'alternate');
  assert.ok(s.heading < -150, `yön ${s.heading}`);
  assert.match(await page.textContent('#messages'), /İşte sürprizim!/);
  assert.equal(await page.textContent('#suggestions button'), 'Bir daha yap', 'modelin önerisi önde');
});

check('Gemini hata verince görünür uyarı ve yerel komut', geminiUrl, async (page) => {
  await say(page, 'ışıkları yak');
  await idle(page);
  assert.equal((await state(page)).led, 'on');
  assert.match(await page.textContent('#notices'), /Yapay zekâ cevap veremedi \(Gemini 429/);
});

check('Bluetooth: bağlanınca sohbet doğrudan robota gider; kapatılan komut gitmez (sahte robot)', offlineUrl, async (page) => {
  const writes = () => page.evaluate(() => window.writes);
  await say(page, 'ışıkları yak');
  await page.waitForFunction(() => document.getElementById('notices').textContent.includes('Robotun bağlı değil'));
  await page.click('#settings-open');
  await page.uncheck('#speak');
  await page.click('#settings-close');
  await page.click('#notices .info button');
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.includes('Sahte'));
  await page.evaluate(() => { window.writes.length = 0; });
  await say(page, '1 saniye ileri git ve ışıkları yak');
  await page.waitForFunction(() => window.writes.includes('018000018000') && window.writes.at(-1) === '03');
  assert.equal((await writes()).at(-2), '000000000000', 'LED öncesi dur');

  await page.click('#settings-open');
  await page.click('#lab summary');
  await page.evaluate(() => { window.writes.length = 0; });
  await page.click('[data-command=forward1] button');
  await page.waitForFunction(() => window.writes.length === 2);
  await page.uncheck('[data-command=stop] [type=checkbox]');
  await page.screenshot({ path: `${OUT}laboratuvar.png` });
  await page.click('#settings-close');
  await page.evaluate(() => { window.writes.length = 0; });
  await say(page, '1 saniye ileri git');
  await page.waitForSelector('#activity .skipped');
  assert.deepEqual(await writes(), []);

  await page.evaluate(() => window.device.gatt.disconnect());
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.startsWith('Simülatör'));
  assert.match(await page.textContent('#notices'), /bağlantısı koptu/);
}, { init: fakeBluetooth });

check('dil ve ses seçimi: İngilizce çalışır, yenileyince kalır', offlineUrl, async (page) => {
  await page.click('#settings-open');
  await page.selectOption('#language', 'en');
  assert.match(await page.textContent('#version'), /^Version \d+\.\d+\.\d+$/);
  assert.ok(!(await page.locator('#voice option').allTextContents()).some((x) => x.includes('Piper')), 'Türkçe ses İngilizcede sunulmaz');
  await page.screenshot({ path: `${OUT}ayarlar.png` });
  await page.reload();
  await page.waitForFunction(() => window.__cyberTalk);
  assert.match(await page.textContent('#messages'), /Tap the microphone/);
  await page.click('#suggestions button');
  await idle(page);
  assert.equal((await state(page)).led, 'on');
  assert.match(await page.textContent('#activity'), /turn right/);
});

check('mikrofon: dinlerken durum görünür, söylenen uygulanır, duyulmazsa tekrar önerilir', offlineUrl, async (page) => {
  await page.click('#mic');
  await page.waitForFunction(() => document.getElementById('face').dataset.state === 'listening');
  await page.screenshot({ path: `${OUT}dinliyor.png` });
  await page.evaluate(() => window.rec.hear('ışıkları yak'));
  await idle(page);
  assert.equal((await state(page)).led, 'on');
  await page.click('#mic');
  await page.evaluate(() => window.rec.fail('no-speech'));
  await page.click('#notices .warn button:not(.close)');
  await page.waitForFunction(() => document.getElementById('face').dataset.state === 'listening');
  await page.click('#stop');
  await page.waitForFunction(() => document.getElementById('face').dataset.state !== 'listening');
}, { init: () => {
  window.SpeechRecognition = class {
    start() { window.rec = this; }
    stop() { this.onend(); }
    hear(transcript) { this.onresult({ results: [Object.assign([{ transcript }], { isFinal: true })] }); this.onend(); }
    fail(error) { this.onerror({ error }); this.onend(); }
  };
} });

const fakePhone = () => {
  window.androidBridge = {};
  window.native = [];
  const listeners = {};
  window.emit = (name, data) => listeners[name]?.(data);
  const id = 'ab210776-333a-666b-2018-bdc2924135';
  const answers = {
    isEnabled: { value: true }, requestDevice: { deviceId: 'd', name: 'XAuRobot (Sahte)' }, requestPermissions: { speechRecognition: 'granted' },
    getServices: { services: [{ uuid: `${id}c0`, characteristics: ['c1', 'c2', 'a3'].map((c) => ({ uuid: id + c, properties: { writeWithoutResponse: true } })) }] },
  };
  const names = 'initialize isEnabled setDisplayStrings requestDevice connect disconnect getServices startNotifications writeWithoutResponse requestPermissions start stop speak removeListener'.split(' ');
  window.Capacitor = {
    PluginHeaders: ['BluetoothLe', 'SpeechRecognition', 'TextToSpeech'].map((name) => ({ name, methods: [...names.map((n) => ({ name: n, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
    nativePromise: async (plugin, method, options) => { window.native.push([plugin, method, options]); return answers[method] ?? {}; },
    nativeCallback: async (_plugin, _method, { eventName }, callback) => { listeners[eventName] = callback; return eventName; },
  };
};
check('Android yolu: anahtar girilir, doğrudan Gemini, telefonun mikrofonu, sesi ve Bluetooth\'u (hepsi sahte)', offlineUrl, async (page) => {
  let sent;
  await page.route('**/vendor/capacitor.js', (route) => route.fulfill({ path: new URL('../node_modules/@capacitor/core/dist/capacitor.js', import.meta.url).pathname }));
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    sent = route.request();
    const plan = { reply: 'Gidiyorum', mood: 'happy', suggestions: [], actions: [{ type: 'move', direction: 'forward', seconds: 0.2 }] };
    return route.fulfill({ headers, json: { candidates: [{ content: { parts: [{ text: JSON.stringify(plan) }] } }] } });
  });
  await page.route((url) => url.pathname === '/', async (route) => {
    const response = await route.fetch();
    return route.fulfill({ response, headers: { 'content-type': 'text/html' }, body: (await response.text()).replace('<script type="module"', '<script src="vendor/capacitor.js"></script><script type="module"') });
  });
  await page.reload();
  await page.waitForFunction(() => window.__cyberTalk && document.querySelector('#notices button'));
  await page.click('#notices button');
  await page.fill('#key', 'deneme-anahtari');
  await page.screenshot({ path: `${OUT}android-anahtar.png` });
  await page.click('#key-form [type=submit]');
  await page.click('#connect');
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.includes('Sahte'));
  await page.click('#mic');
  await page.waitForFunction(() => window.native.some(([, method]) => method === 'start'));
  await page.evaluate(() => { window.emit('partialResults', { matches: ['biraz ilerle'] }); window.emit('listeningState', { status: 'stopped' }); });
  await page.waitForFunction(() => window.native.some(([, , o]) => o?.value === '018000018000'));
  await idle(page);
  assert.ok(await page.evaluate(() => window.native.some(([p, m, o]) => p === 'TextToSpeech' && m === 'speak' && o.text === 'Gidiyorum' && o.lang === 'tr-TR')));
  assert.equal(sent.headers()['x-goog-api-key'], 'deneme-anahtari');
  assert.ok(!sent.url().includes('deneme'), 'anahtar adreste gitmez');
  await page.screenshot({ path: `${OUT}android-bagli.png` });
}, { viewport: { width: 393, height: 780 }, init: fakePhone });

check('telefon genişliğinde her şey ekrana sığar', offlineUrl, async (page) => {
  const fits = async () => {
    const over = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight, Math.ceil(document.querySelector('#composer').getBoundingClientRect().bottom) - innerHeight]);
    assert.ok(over.every((n) => n <= 0), `taşma ${over}`);
  };
  await fits();
  await page.screenshot({ path: `${OUT}telefon.png` });
  await say(page, 'Sola dön, 2 saniye ileri git, ışıkları yak ve müzik çal');
  await page.waitForSelector('#activity .current');
  await page.screenshot({ path: `${OUT}telefon-hareket.png` });
  await fits();
  assert.ok(await page.evaluate(() => document.querySelector('#messages').clientHeight) > 90, 'sohbet alanı okunur kalmalı');
  await page.click('#settings-open');
  await page.screenshot({ path: `${OUT}telefon-ayarlar.png` });
  assert.ok(await page.evaluate(() => { const d = document.querySelector('#settings'); return d.scrollWidth <= d.clientWidth; }), 'ayarlar yatay taşmaz');
}, { viewport: { width: 375, height: 700 }, init: fakeBluetooth });

await Promise.all(parallel.map((start) => start()));
await browser.close();
offlineApp.close(); geminiApp.close();
console.log(failed ? `${failed} akış başarısız` : 'Tüm akışlar geçti');
process.exit(failed ? 1 : 0);
