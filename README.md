# Cyber Talk Asistanı

Clementoni Cyber Talk oyuncak robotuyla konuşun, dediğinizi yapsın: dönsün, gözlerini yaksın, müzik çalsın, cevap versin.

![Bilgisayardaki arayüz: solda robotun yüzü ve sanal robot, sağda sohbet](docs/gorseller/bilgisayar.png)

| Seni dinlerken | Telefon genişliğinde | Ayarlar |
|---|---|---|
| ![Dinleme durumu](docs/gorseller/dinliyor.png) | ![Telefon genişliğindeki arayüz](docs/gorseller/telefon.png) | ![Dil, yapay zeka ve ses ayarları](docs/gorseller/ayarlar.png) |

## Neler yapıyor?
- Türkçe ya da İngilizce cümleyi (sesli veya yazılı) robot hareketlerine çevirir: "etrafında dön ve ışıkları yak".
- Yapay zeka olarak Claude ya da Gemini kullanır. İkisi de yoksa temel komutları kendi başına anlar.
- Robotunuz yoksa ekrandaki sanal robotla çalışır.
- "Dur" yapay zekayı beklemez; düğme, Esc ve sesle hemen çalışır.

## Durum
| Parça | Durum |
|---|---|
| Hareket ve ışık | Gerçek robotta denendi |
| Müzik ve bipler robottan | Çalışıyor, hoparlörün kalitesi sınırlı |
| Konuşma robottan | Zor anlaşılıyor; konuşma bu yüzden bilgisayardan çıkar |
| Claude | 20 örnek cümlenin 20'sinde doğru hareket |
| Gemini | Kod hazır, gerçek anahtarla henüz sınanmadı |
| Android | Proje hazır, APK henüz derlenip telefonda denenmedi |

## Başlangıç
Node.js 22+ ve Google Chrome gerekir.

```sh
npm install
npm start        # http://localhost:5173 (Chrome ile aç)
```

Robotu **yere** koyun, telefondaki Clementoni uygulamasını kapatın, **Robota bağlan**'a basıp `XAuRobot`'u seçin. Hareketler ters ya da eksikse **Ayarlar → Laboratuvar**'dan düzeltebilirsiniz.

## Yapay zeka
- **Claude (varsayılan):** Bilgisayarda kurulu ve oturum açılmış Claude Code'u kullanır, API anahtarı istemez.
- **Gemini:** `cp .env.example .env` ile ayar dosyası oluşturun, `GEMINI_API_KEY=` satırına anahtarınızı yazın, uygulamayı yeniden başlatın ve modeli **Ayarlar**'dan seçin.

`.env` dosyası git'e girmez. Cümleler seçilen modelin sağlayıcısına gider; ayrıntılar [SECURITY.md](SECURITY.md) içinde.

## Sesler
Bağlıyken müzik, efektler ve duygu bipleri robottan, konuşma bu cihazdan çıkar; **Ayarlar**'dan değiştirilebilir. İsteyen `npm run setup:voice` ile Piper'ın doğal Türkçe sesini kurabilir (Python 3 gerekir, yaklaşık 63 MB). Bu ses modelinin lisansı CC BY-NC-SA 4.0'dır, ticari kullanılamaz.

## Android
```sh
npm run android   # cyber-talk.apk üretir
```
JDK 21 ve Android SDK (platform 37, build-tools) gerekir; SDK `ANDROID_HOME` ya da `~/Library/Android/sdk` içinde aranır. Android 8 ve üstü hedeflenir. Gemini anahtarı uygulamanın içinde girilir, pakete konmaz.

## Geliştirme
```sh
npm run verify   # tüm testler + ekran görüntüleri: evidence/latest/
npm run eval     # seçili modeli 20 cümleyle sınar (kullanım hakkı harcar)
```
`verify` sahte robot ve sahte model kullanır; her commit'ten önce otomatik çalışır. Yeni dil için `public/js/i18n.js` ve `public/js/offline.js` dosyalarına ekleme yapın; testler eksik metinleri yakalar.

### Yeni sürüm
1. `CHANGELOG.md` içine yeni sürümün başlığını ve değişiklikleri yazıp commit'leyin.
2. `npm version minor` (özellik) ya da `npm version patch` (düzeltme) çalıştırın. Komut `package.json`, arayüz ve APK sürümünü birlikte değiştirir, commit ve `v0.x.y` etiketi oluşturur.
3. `git push --follow-tags`

| Belge | İçerik |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Kapsam ve ölçülebilir hedefler |
| [DESIGN.md](DESIGN.md) | Mimari kurallar ve kararların nedeni |
| [SECURITY.md](SECURITY.md) | Güven sınırları ve kabul edilen riskler |
| [CHANGELOG.md](CHANGELOG.md) | Sürümler ve değişiklikler |
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | Robotun Bluetooth komutları |

Bu bağımsız bir hobi projesidir; Clementoni ile bir bağlantısı yoktur.
