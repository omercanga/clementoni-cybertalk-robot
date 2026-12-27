import { toHex } from './profile.js';

const full = (short) => `0000${short}-0000-1000-8000-00805f9b34fb`;
export const DEFAULT_CHARACTERISTIC = full('fff5');
// 0xFEBA bilerek yok: bkz. SECURITY.md
export const KNOWN_SERVICES = [
  full('fff3'), full('fff0'), full('ffe0'), full('ffe5'), full('180a'), full('180f'),
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];

export class BleDriver {
  name = 'Robot';
  characteristics = [];
  target = null;
  #device = null;
  #queue = Promise.resolve();

  constructor({ bluetooth, profile, onLog = () => {}, onDisconnect = () => {} }) {
    Object.assign(this, { bluetooth, profile, onLog, onDisconnect });
  }

  get connected() { return this.#device?.gatt.connected === true; }

  async connect(extraServices = []) {
    this.#device = await this.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [...new Set([...KNOWN_SERVICES, ...extraServices])],
    });
    this.name = this.#device.name || 'Adsız robot';
    this.#device.addEventListener('gattserverdisconnected', () => {
      this.target = null;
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
      this.target = this.characteristics.find((c) => c.uuid === DEFAULT_CHARACTERISTIC) ?? null;
    } catch (error) {
      this.disconnect();
      throw error;
    }
  }

  async #listen(ch) {
    try {
      ch.addEventListener('characteristicvaluechanged', (e) => {
        const v = e.target.value;
        this.onLog(`← ${ch.uuid.slice(4, 8)}: ${toHex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))}`);
      });
      await ch.startNotifications();
    } catch (error) {
      this.onLog(`Bildirim açılamadı (${ch.uuid.slice(4, 8)}): ${error.message}`);
    }
  }

  selectTarget(uuid) { this.target = this.characteristics.find((c) => c.uuid === uuid) ?? null; }
  disconnect() { if (this.#device?.gatt.connected) this.#device.gatt.disconnect(); }

  /** Asistan yalnızca kullanıcının doğruladığı komutları kullanabilir. */
  supports(command) { return this.connected && this.target !== null && this.profile.isVerified(command); }

  async send(command) {
    if (!this.profile.isVerified(command)) throw new Error(`Doğrulanmamış komut: ${command}`);
    return this.sendRaw(this.profile.bytes(command));
  }

  /** Laboratuvar denemeleri için. Yazmalar sıraya girer; GATT aynı anda tek işlem kabul eder. */
  sendRaw(bytes) {
    const job = this.#queue.then(async () => {
      if (!this.connected || !this.target) throw new Error('Robot bağlı değil ya da yazma kanalı seçilmedi.');
      if (this.target.properties.writeWithoutResponse) await this.target.writeValueWithoutResponse(bytes);
      else await this.target.writeValueWithResponse(bytes);
      this.onLog(`→ ${toHex(bytes)}`);
    });
    this.#queue = job.catch(() => {});
    return job;
  }
}
