# Cyber Talk Asistanı

Clementoni Cyber Talk robotunu Türkçe konuşarak ya da yazarak yöneten web uygulaması.

```sh
npm install
npm start        # http://localhost:5173 (Chrome ile aç)
npm run verify   # tüm testler + ekran görüntüleri: evidence/latest/
```

Node 22+ ve Google Chrome gerekir.

## Yapay zekâ
Varsayılan beyin Claude'dur: bilgisayarda kurulu ve oturum açılmış Claude Code'u kullanır, API anahtarı istemez.

Başka model için `cp .env.example .env` ile ayar dosyası oluştur, `BRAIN` değerini değiştir (`gemini` için `GEMINI_API_KEY` de gerekir) ve uygulamayı yeniden başlat. `npm run eval` seçili modeli 20 cümleyle sınar.

## Gerçek robot
Robot Bluetooth listesinde `XAuRobot` adıyla görünür. İlk bağlantıda komutları doğrulamak için [docs/PROTOCOL.md](docs/PROTOCOL.md) adımlarını izle.

## Robotun hoparlörü
Bağlıyken müzik, efektler ve duygu bipleri robottan, konuşma bilgisayardan çıkar; Laboratuvar'dan değiştirilebilir. Robottan konuşma yalnızca macOS'ta çalışır.

## Doğal konuşma sesi
`npm run setup:voice` Piper'ın Türkçe sesini `.voice/` klasörüne kurar (Python 3 gerekir, yaklaşık 63 MB model). Metin internete gitmez. Ses modelinin lisansı CC BY-NC-SA 4.0'dır, ticari kullanılamaz. Kurulu değilse Mac'in ya da tarayıcının sesi kullanılır.

## Belgeler
[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [SECURITY.md](SECURITY.md) · [CLAUDE.md](CLAUDE.md)
