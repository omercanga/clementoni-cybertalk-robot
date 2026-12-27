# Tasarım

```
ses/yazı → brain (Claude | Gemini | çevrimdışı) → validatePlan → Runner → sürücü (simülatör | BLE)
                                                          └→ müzik (bilgisayar hoparlörü)
```

## Değişmez kurallar
1. **Model asla bayt üretmez.** Yalnızca `actions.js` içindeki eylem listesinden seçer. Neden: modelin uydurduğu bayt donanıma gitmemeli.
2. **Her plan `validatePlan`'dan geçer.** Süre, tur ve eylem sayısı orada sınırlanır.
3. **"Dur" yereldir.** Ağ ve model beklenmez.
4. **Sürücüler aynı arayüzü uygular:** `supports(command)`, `send(command)`. Yeni platform = yeni sürücü.
5. **Desteklenmeyen eylem sessizce yutulmaz;** kullanıcıya "atlandı" diye bildirilir.
6. **`actions.js`, `runner.js`, `offline.js`, `simulator.js` DOM kullanmaz.** Neden: telefona taşınacak ve Node'da test edilecekler.

## Kararlar
- **Web sürümünde derleme adımı ve bağımlılık yok.** `playwright-core` yalnızca test, Capacitor paketleri yalnızca Android içindir. `scripts/build-www.mjs` `public/` klasörünü köprü dosyasıyla birlikte `www/` içine kopyalar.
- **Fonksiyon çağırma yerine JSON şemalı tek yanıt.** Cevap ve eylemler tek istekte gelir.
- **Beyin değiştirilebilir.** Ayarlar'dan seçilir, `BRAIN` varsayılanı belirler; talimat ve şema `public/js/prompt.js` içinde ortaktır. Yeni model = `plan({ text, history, lang })` döndüren yeni dosya ve `npm run eval`.
- **Claude, kurulu Claude Code üzerinden çağrılır.** API anahtarı gerekmez ama yalnız bu bilgisayarda çalışır; telefon doğrudan Gemini'ye bağlanır.
- **Ses robottan ya da bilgisayardan çıkar.** Bağlıyken müzik ve efekt robottan, konuşma bilgisayardan çıkar; Ayarlar'dan değiştirilebilir. Neden: kullanıcı robottan çıkan konuşmayı anlaşılmaz buldu. Mikrofonlu anlaşılırlık ölçümleri odadaki sesler karıştığı için kesin değildir. Robotun tek hoparlörü olduğundan konuşma, müzik ve efekt sıraya girer.
- **Konuşma yerel motorlarla üretilir** (`server/tts.js`): Piper kuruluysa o, yoksa Mac'in `say` komutu, o da yoksa tarayıcının sesi. Telefonda telefonun kendi sesi kullanılır. Piper modelinin lisansı ticari kullanıma kapalı.
- **Robot konuşmaya duygu bipiyle eşlik eder.** Model cevapla birlikte `mood` seçer; bipler hoparlörün güçlü aralığındadır.
- **Ses çalarken LED bitleri ses bitleriyle birlikte yazılır**, çünkü ses kipi de LED kanalından açılır.
- **Telefon farkları tek dosyada:** `native.js`, Capacitor eklentilerini Web Bluetooth ve `speech.js` arayüzüne uydurur; `ble.js` hangi ortamda olduğunu bilmez.
- **Arayüzün merkezi robotun yüzü.** Dinleme, düşünme, konuşma ve hareket hem yüzden hem tek satır yazıdan okunur. Plan adımları sırayla işaretlenir. Bildirimler sohbete karışmaz ve mümkünse çözüm düğmesi taşır.
- **"Dur" düğmesi hep aynı yerde görünür;** bir şey sürerken dolu kırmızı olur.
- **Metinler `i18n.js` içindedir.** Kodda kullanıcıya görünen sabit metin yazma. Bilinen eksik: sunucu ve Bluetooth hata ayrıntıları yalnız Türkçe.
- **Tur süresi ayarlanabilir.** Robotta konum sensörü yok; dönüş zamanla ölçülür, zemine ve pile göre değişir.
