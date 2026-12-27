// Kritik akışları gerçek Chrome'da sınar. Robot ve Gemini SAHTEDİR.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createGemini } from '../server/gemini.js';
import { createApp } from '../server/server.js';

const OUT = new URL('../evidence/latest/', import.meta.url).pathname;
await mkdir(OUT, { recursive: true });

const listen = (app) => new Promise((r) => app.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${app.address().port}/`)));
const offlineApp = createApp();
const answers = {
  'Bana sürpriz yap': { reply: 'İşte sürprizim!', actions: [{ type: 'led', effect: 'alternate' }, { type: 'spin', direction: 'left', turns: 0.5 }] },
};
const fakeGemini = async (_url, init) => {
  const text = JSON.parse(init.body).contents.at(-1).parts[0].text;
  if (!answers[text]) return { ok: false, status: 429, json: async () => ({ error: { status: 'RESOURCE_EXHAUSTED' } }) };
  return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(answers[text]) }] } }] }) };
};
const geminiApp = createApp({ plan: createGemini({ apiKey: 'test', fetch: fakeGemini }), label: 'sahte-gemini' });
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
  assert.equal(await page.isVisible('#examples'), false, 'örnekler ilk mesajdan sonra gizlenmeli');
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
  await page.click('#lab-open');
  await page.check('[name=audio][value=computer]');
  await page.click('#lab-close');
  await say(page, 'ışıkları yak');
  await idle(page);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.audio), 0, 'bilgisayar seçiliyken robota ses gitmez');
  await page.click('#lab-open');
  await page.check('[name=audio][value=mixed]');
  await page.click('#lab-close');
  await say(page, 'gözlerini kapat');
  await idle(page);
  await page.waitForTimeout(300);
  await page.waitForFunction(() => window.audio > 5 && window.writes.at(-2) === '10');
  assert.ok(await page.evaluate(() => window.audio) < 100, 'karma kipte robota yalnız kısa bip gider');
  await page.waitForFunction(() => window.__cyberTalk.voice.engine === 'browser' || window.__cyberTalk.voice.speaking);
  await page.evaluate(() => { window.audio = 0; });
  await page.click('#lab-open');
  await page.screenshot({ path: `${OUT}ses.png` });
  await page.click('#lab-close');
  await say(page, 'müzik çal');
  await page.waitForFunction(() => window.audio > 40 && window.writes.includes('14'));
  await say(page, 'dur');
  await page.waitForFunction(() => window.writes.at(-2) === '10');
  const n = await page.evaluate(() => window.audio);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.audio), n, 'durdurduktan sonra paket gitmez');

  await page.click('#lab-open');
  await page.check('[name=audio][value=robot]');
  await page.click('#lab-close');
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
});

check('Gemini hata verince görünür uyarı ve yerel komut', geminiUrl, async (page) => {
  await say(page, 'ışıkları yak');
  await idle(page);
  assert.equal((await state(page)).led, 'on');
  assert.match(await page.textContent('#messages'), /Yapay zekâ cevap veremedi \(Gemini 429/);
});

check('Bluetooth: bağlanınca sohbet doğrudan robota gider; kapatılan komut gitmez (sahte robot)', offlineUrl, async (page) => {
  const writes = () => page.evaluate(() => window.writes);
  await say(page, 'ışıkları yak');
  await page.waitForFunction(() => document.getElementById('messages').textContent.includes('Robot bağlı değil'));
  await page.uncheck('#speak');
  await page.click('#connect');
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.includes('Sahte'));
  await page.evaluate(() => { window.writes.length = 0; });
  await say(page, '1 saniye ileri git ve ışıkları yak');
  await page.waitForFunction(() => window.writes.includes('018000018000') && window.writes.at(-1) === '03');
  assert.equal((await writes()).at(-2), '000000000000', 'LED öncesi dur');

  await page.click('#lab-open');
  await page.evaluate(() => { window.writes.length = 0; });
  await page.click('[data-command=forward1] button');
  await page.waitForFunction(() => window.writes.length === 2);
  await page.uncheck('[data-command=stop] [type=checkbox]');
  await page.screenshot({ path: `${OUT}laboratuvar.png` });
  await page.click('#lab-close');
  await page.evaluate(() => { window.writes.length = 0; });
  await say(page, '1 saniye ileri git');
  await page.waitForSelector('#activity .skipped');
  assert.deepEqual(await writes(), []);

  await page.evaluate(() => window.device.gatt.disconnect());
  await page.waitForFunction(() => document.getElementById('driver-status').textContent.startsWith('Simülatör'));
}, { init: fakeBluetooth });

check('telefon genişliğinde yatay taşma yok', offlineUrl, async (page) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(over <= 0, `${over}px taşma`);
  await page.screenshot({ path: `${OUT}telefon.png`, fullPage: true });
}, { viewport: { width: 375, height: 760 } });

await Promise.all(parallel.map((start) => start()));
await browser.close();
offlineApp.close(); geminiApp.close();
console.log(failed ? `${failed} akış başarısız` : 'Tüm akışlar geçti');
process.exit(failed ? 1 : 0);
