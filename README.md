# Cyber Talk Asistanı

Clementoni Cyber Talk robotunu Türkçe ya da İngilizce konuşarak, yazarak yöneten uygulama. Bilgisayarda Chrome'da, telefonda Android uygulaması olarak çalışır.

```sh
npm install
npm start        # http://localhost:5173 (Chrome ile aç)
npm run verify   # tüm testler + ekran görüntüleri: evidence/latest/
```

Node 22+ ve Google Chrome gerekir.

## Yapay zekâ
Varsayılan beyin Claude'dur: bilgisayarda kurulu ve oturum açılmış Claude Code'u kullanır, API anahtarı istemez.

Gemini için `cp .env.example .env` ile ayar dosyası oluştur, `GEMINI_API_KEY=` satırına anahtarı yaz ve uygulamayı yeniden başlat; model artık **Ayarlar**'dan seçilebilir. `BRAIN` varsayılanı belirler. `npm run eval` seçili modeli 20 cümleyle sınar.

## Gerçek robot
Robot Bluetooth listesinde `XAuRobot` adıyla görünür. İlk bağlantıda komutları doğrulamak için [docs/PROTOCOL.md](docs/PROTOCOL.md) adımlarını izle.

## Robotun hoparlörü
Bağlıyken müzik, efektler ve duygu bipleri robottan, konuşma bilgisayardan çıkar; **Ayarlar**'dan değiştirilebilir. Robottan konuşma yalnızca macOS'ta çalışır.

## Doğal konuşma sesi
`npm run setup:voice` Piper'ın Türkçe sesini `.voice/` klasörüne kurar (Python 3 gerekir, yaklaşık 63 MB model). Metin internete gitmez. Ses modelinin lisansı CC BY-NC-SA 4.0'dır, ticari kullanılamaz. Kurulu değilse Mac'in ya da tarayıcının sesi kullanılır.

## Android
```sh
npm run android   # cyber-talk.apk üretir
```
JDK 21 ve Android SDK (platform 37, build-tools) gerekir; SDK `ANDROID_HOME` ya da `~/Library/Android/sdk` içinde aranır. APK'yı telefona gönder, dosyayı aç ve bilinmeyen kaynaklardan yüklemeye izin ver. Android 8 ve üstü gerekir. Serbest sohbet için Gemini anahtarı uygulamanın içinde, **Ayarlar**'da girilir; pakete konmaz.

## Yeni dil eklemek
`public/js/i18n.js` içine bir sözlük ve öneri seti, `public/js/offline.js` içine bir kalıp seti ekle. Testler eksik metinleri yakalar.

## Belgeler
[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [SECURITY.md](SECURITY.md) · [CLAUDE.md](CLAUDE.md)
