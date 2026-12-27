import { toHex } from './profile.js';
import { sleep } from './runner.js';

const full = (short) => `0000${short}-0000-1000-8000-00805f9b34fb`;
// Gerçek Cyber Talk'tan okundu (docs/PROTOCOL.md). C1 motor, C2 LED kanalı.
export const ROBOT_NAME = 'XAuRobot';
export const LED_CHARACTERISTIC = 'ab210776-333a-666b-2018-bdc2924135c2';
export const AUDIO_CHARACTERISTIC = 'ab210776-333a-666b-2018-bdc2924135a3';
// Ses LED kanalından açılıp kapanır.
export const AUDIO_START = 0x14;
export const AUDIO_END = 0x10;
export const LED_FRAME_MS = 350;
export const MOTOR_CHARACTERISTIC = 'ab210776-333a-666b-2018-bdc2924135c1';
// 0xFEBA bilerek yok: bkz. SECURITY.md
export const KNOWN_SERVICES = [
  'ab210776-333a-666b-2018-bdc2924135c0',
  'ab210776-333a-666b-2018-bdc2924135a0',
  '00000000-0001-11e1-9ab4-0002a5d5c51b',
  full('fff3'), full('fff0'), full('ffe0'), full('ffe5'), full('180a'), full('180f'),
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];

const shortId = (uuid) => (uuid.endsWith('-0000-1000-8000-00805f9b34fb') ? uuid.slice(4, 8) : `${uuid.slice(0, 8)}…${uuid.slice(-2)}`);

export class BleDriver {
  name = 'Robot';
  characteristics = [];
  target = null;
  ledTarget = null;
  audioTarget = null;
  /** Deneysel: ses çalarken LED karelerini ses bitleriyle birleştirip gönder. */
  ledsDuringAudio = false;
  #streaming = false;
  #ledFrame = Uint8Array.of(0);
  #ledTimer = null;
  #device = null;
  #queue = Promise.resolve();

  constructor({ bluetooth, profile, onLog = () => {}, onDisconnect = () => {} }) {
    Object.assign(this, { bluetooth, profile, onLog, onDisconnect });
  }

  get connected() { return this.#device?.gatt.connected === true; }

  async connect(extraServices = [], { showAll = false } = {}) {
    this.#device = await this.bluetooth.requestDevice({
      ...(showAll ? { acceptAllDevices: true } : { filters: [{ namePrefix: ROBOT_NAME }] }),
      optionalServices: [...new Set([...KNOWN_SERVICES, ...extraServices])],
    });
    this.name = this.#device.name || 'Adsız robot';
    this.#device.addEventListener('gattserverdisconnected', () => {
      clearInterval(this.#ledTimer);
      this.target = null;
      this.ledTarget = null;
      this.audioTarget = null;
      this.characteristics = [];
      this.onDisconnect();
    });
    try {
      const server = await this.#device.gatt.connect();
      const services = await server.getPrimaryServices();
      const found = [];
      for (const service of services) {
        for (const ch of await service.getCharacteristics()) {
          found.push(ch);
          const props = ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter((p) => ch.properties[p]);
          this.onLog(`${service.uuid} / ${ch.uuid} [${props.join(', ')}]`);
          if (ch.properties.notify) await this.#listen(ch);
        }
      }
      this.characteristics = found.filter((c) => c.properties.write || c.properties.writeWithoutResponse);
      this.target = this.characteristics.find((c) => c.uuid === MOTOR_CHARACTERISTIC) ?? null;
      this.ledTarget = this.characteristics.find((c) => c.uuid === LED_CHARACTERISTIC) ?? null;
      this.audioTarget = this.characteristics.find((c) => c.uuid === AUDIO_CHARACTERISTIC) ?? null;
      this.#ledFrame = Uint8Array.of(0);
    } catch (error) {
      this.disconnect();
      throw error;
    }
  }

  async #listen(ch) {
    try {
      ch.addEventListener('characteristicvaluechanged', (e) => {
        const v = e.target.value;
        this.onLog(`← ${shortId(ch.uuid)}: ${toHex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))}`);
      });
      await ch.startNotifications();
    } catch (error) {
      this.onLog(`Bildirim açılamadı (${shortId(ch.uuid)}): ${error.message}`);
    }
  }

  selectTarget(uuid) { this.target = this.characteristics.find((c) => c.uuid === uuid) ?? null; }
  disconnect() { if (this.#device?.gatt.connected) this.#device.gatt.disconnect(); }

  /** Asistan yalnızca kullanıcının doğruladığı komutları kullanabilir. */
  supports(command) { return this.connected && this.#channel(command) !== null && this.profile.isVerified(command); }

  async send(command) {
    if (!this.profile.isVerified(command)) throw new Error(`Doğrulanmamış komut: ${command}`);
    return this.transmit(command);
  }

  #channel(command) { return command.startsWith('led_') ? this.ledTarget : this.target; }

  /** Doğrulama aramadan gönderir; yalnız Laboratuvar denemeleri doğrudan çağırır. */
  async transmit(command) {
    const frames = this.profile.frames(command);
    if (!frames) throw new Error('Geçersiz hex. Örnek: 018000018000');
    if (!command.startsWith('led_')) return this.#write(this.target, frames[0]);
    clearInterval(this.#ledTimer);
    await this.#showLed(frames[0]);
    if (frames.length > 1) {
      let i = 0;
      clearInterval(this.#ledTimer);
      this.#ledTimer = setInterval(() => {
        i = (i + 1) % frames.length;
        this.#showLed(frames[i], { quiet: true }).catch(() => clearInterval(this.#ledTimer));
      }, LED_FRAME_MS);
    }
  }

  /** Ses sürerken LED baytı ses kipini bozabilir; kare saklanır ve ses bitince uygulanır. */
  async #showLed(frame, options) {
    this.#ledFrame = frame;
    if (!this.#streaming) return this.#write(this.ledTarget, frame, options);
    if (this.ledsDuringAudio) return this.#write(this.ledTarget, Uint8Array.of(AUDIO_START | frame[0]), options);
  }

  get canPlayAudio() { return this.connected && this.ledTarget !== null && this.audioTarget !== null; }

  /**
   * ADPCM baytlarını gerçek zamanlı hızda, 20'şer bayt gönderir.
   * Paketler art arda yığılırsa Bluetooth tamponu taşar, kaybolan tek paket bile sesi bozar.
   * Bu yüzden geç kalınsa da iki paket arasında en az minGap beklenir.
   */
  async playAudio(bytes, rate, signal) {
    if (!this.canPlayAudio) throw new Error('Robotun ses kanalı bulunamadı.');
    const PACKET = 20;
    const interval = (PACKET * 2 * 1000) / rate;
    const minGap = interval * 0.6;
    this.#streaming = true;
    try {
      await this.#write(this.ledTarget, Uint8Array.of(AUDIO_START));
      await sleep(100, signal);
      let planned = performance.now();
      let due = planned;
      for (let at = 0; at < bytes.length && !signal?.aborted; at += PACKET) {
        const packet = new Uint8Array(PACKET);
        packet.set(bytes.subarray(at, at + PACKET));
        while (performance.now() < due && !signal?.aborted) await sleep(due - performance.now(), signal);
        if (signal?.aborted) break;
        await this.#write(this.audioTarget, packet, { quiet: true });
        planned += interval;
        due = Math.max(planned, performance.now() + minGap);
      }
      if (!signal?.aborted) await sleep(150, signal);
    } finally {
      this.#streaming = false;
      if (this.connected) {
        await this.#write(this.ledTarget, Uint8Array.of(AUDIO_END));
        await this.#write(this.ledTarget, this.#ledFrame);
      }
    }
  }

  /** Yazmalar sıraya girer; GATT aynı anda tek işlem kabul eder. */
  #write(channel, bytes, { quiet = false } = {}) {
    const job = this.#queue.then(async () => {
      if (!this.connected || !channel) throw new Error('Robot bağlı değil ya da yazma kanalı seçilmedi.');
      if (channel.properties.writeWithoutResponse) await channel.writeValueWithoutResponse(bytes);
      else await channel.writeValueWithResponse(bytes);
      if (!quiet) this.onLog(`→ ${toHex(bytes)}`);
    });
    this.#queue = job.catch(() => {});
    return job;
  }
}
