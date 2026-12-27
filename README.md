# Cyber Talk Asistanı

Clementoni Cyber Talk robotunu Türkçe konuşarak ya da yazarak yöneten web uygulaması.

```sh
npm install
npm start        # http://localhost:5173 (Chrome ile aç)
npm run verify   # tüm testler + ekran görüntüleri: evidence/latest/
```

Node 22+ ve Google Chrome gerekir.

## Gemini
`cp .env.example .env`, ardından `.env` içine `GEMINI_API_KEY` yaz ve `npm start`'ı yeniden başlat. Anahtar yoksa temel komutlar yine çalışır.

## Gerçek robot
Robot Bluetooth listesinde `XAuRobot` adıyla görünür. İlk bağlantıda komutları doğrulamak için [docs/PROTOCOL.md](docs/PROTOCOL.md) adımlarını izle.

## Belgeler
[PRODUCT.md](PRODUCT.md) · [DESIGN.md](DESIGN.md) · [SECURITY.md](SECURITY.md) · [CLAUDE.md](CLAUDE.md)
