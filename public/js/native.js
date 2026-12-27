// Android uygulamasında tarayıcı özelliklerinin karşılıkları. Web'de `native` null olur.
import { t } from './i18n.js';
import { toHex } from './profile.js';

const Capacitor = globalThis.capacitorExports;
const isNative = Capacitor?.Capacitor.isNativePlatform() ?? false;

function fromHex(hex) {
  const bytes = Uint8Array.from((hex ?? '').replace(/\s/g, '').match(/../g) ?? [], (b) => parseInt(b, 16));
  return new DataView(bytes.buffer);
}

/** BluetoothLe eklentisini, ble.js'in kullandığı Web Bluetooth arayüzüne uydurur. */
export function createBluetooth(plugin) {
  class Characteristic extends EventTarget {
    constructor(ids, info, handles) { super(); this.ids = ids; this.handles = handles; this.uuid = info.uuid; this.properties = info.properties; }
    writeValueWithoutResponse(value) { return plugin.writeWithoutResponse({ ...this.ids, value: toHex(value) }); }
    writeValueWithResponse(value) { return plugin.write({ ...this.ids, value: toHex(value) }); }
    async startNotifications() {
      const { deviceId, service, characteristic } = this.ids;
      this.handles.push(await plugin.addListener(`notification|${deviceId}|${service}|${characteristic}`, ({ value }) => {
        this.value = fromHex(value);
        this.dispatchEvent(new Event('characteristicvaluechanged'));
      }));
      await plugin.startNotifications(this.ids);
    }
  }

  return {
    async requestDevice({ filters, optionalServices }) {
      await plugin.initialize({ androidNeverForLocation: true });
      if (!(await plugin.isEnabled()).value) await plugin.requestEnable();
      await plugin.setDisplayStrings({ scanning: t('scan.scanning'), cancel: t('scan.cancel'), availableDevices: t('scan.available'), noDeviceFound: t('scan.none') });
      let found;
      try { found = await plugin.requestDevice({ namePrefix: filters?.[0].namePrefix, optionalServices }); }
      catch (error) { throw Object.assign(new Error(error.message), { name: 'NotFoundError' }); }
      const { deviceId, name } = found;
      const device = new EventTarget();
      device.name = name;
      const handles = [];
      const lost = () => {
        if (!device.gatt.connected) return;
        device.gatt.connected = false;
        for (const h of handles.splice(0)) h.remove();
        device.dispatchEvent(new Event('gattserverdisconnected'));
      };
      device.gatt = {
        connected: false,
        async connect() {
          handles.push(await plugin.addListener(`disconnected|${deviceId}`, lost));
          await plugin.connect({ deviceId });
          device.gatt.connected = true;
          return {
            async getPrimaryServices() {
              const { services } = await plugin.getServices({ deviceId });
              return services.filter((s) => optionalServices.includes(s.uuid)).map((s) => ({
                uuid: s.uuid,
                getCharacteristics: async () => s.characteristics.map((c) => new Characteristic({ deviceId, service: s.uuid, characteristic: c.uuid }, c, handles)),
              }));
            },
          };
        },
        disconnect() { plugin.disconnect({ deviceId }).catch(() => {}).then(lost); },
      };
      return device;
    },
  };
}

/** Telefonun konuşma tanıması; speech.js içindeki listen ile aynı sözleşme. */
export function createListen(plugin) {
  return ({ lang, onInterim, onFinal, onError, onEnd }) => {
    let last = '';
    let finished = false;
    const handles = [];
    const finish = (error) => {
      if (finished) return;
      finished = true;
      for (const h of handles) h.remove();
      if (error) onError(error);
      else if (last) onFinal(last);
      else onError('no-speech');
      onEnd();
    };
    (async () => {
      const { speechRecognition } = await plugin.requestPermissions();
      if (speechRecognition !== 'granted') return finish('not-allowed');
      handles.push(await plugin.addListener('partialResults', ({ matches }) => { if (matches?.[0]) { last = matches[0]; onInterim(last); } }));
      handles.push(await plugin.addListener('listeningState', ({ status }) => {
        // Son metin, "stopped" olayından hemen sonra gelebiliyor.
        if (status === 'stopped') setTimeout(finish, 400);
      }));
      await plugin.start({ language: lang, partialResults: true, popup: false });
    })().catch((error) => finish(/no match|no speech/i.test(error.message) ? 'no-speech' : /network/i.test(error.message) ? 'network' : error.message));
    return () => { plugin.stop().catch(() => {}); setTimeout(finish, 1200); };
  };
}

function build() {
  const { registerPlugin } = Capacitor;
  const tts = registerPlugin('TextToSpeech');
  return {
    bluetooth: createBluetooth(registerPlugin('BluetoothLe')),
    listen: createListen(registerPlugin('SpeechRecognition')),
    speak: (text, lang) => tts.speak({ text, lang }),
    hush: () => { tts.stop().catch(() => {}); },
  };
}
export const native = isNative ? build() : null;
