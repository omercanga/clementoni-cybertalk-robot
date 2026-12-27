# Cyber Talk Asistanı

Clementoni Cyber Talk robotunu sesle/yazıyla yöneten web uygulaması. Arayüz ve belgeler Türkçe, kod tanımlayıcıları İngilizce.

Önce oku: `PRODUCT.md` (ne yapmalı), `DESIGN.md` (nasıl uymalı), `SECURITY.md` (hangi tehdit gerçek). Bluetooth işi için `docs/PROTOCOL.md`.

## Çalışma döngüsü
1. **Bağlam:** Yukarıdaki dosyaları oku.
2. **Hedef:** İşe ölçülebilir bir bitiş koşulu yaz ("durdurma 300 ms altında"), adım listesi değil.
3. **Çalışma:** Hedefi sınayan testi ekle, sonra kodu yaz.
4. **Kanıt:** `npm run verify`. Geçmezse 3. adıma dön.
5. **İnceleme:** Aşağıdaki riskli alanlarda insan onayı al.

"Bitti" derken çalıştırılan komutu, çıktısını ve gerekiyorsa `evidence/latest/` ekran görüntüsünü göster.

## Git ve sürüm
- Commit mesajlarına "Co-Authored-By" ya da benzeri yapay zekâ etiketi ekleme.
- Kullanıcının fark edeceği her değişikliği `CHANGELOG.md` içinde "Yayımlanmadı" altına yaz. Sürüm adımları README.md içinde.

## Kanıtın sınırı
`verify` simülatör, sahte Bluetooth ve sahte model kullanır. Gerçek robot ya da gerçek model hakkında kanıt değildir; bunları ayrıca söyle.

Talimatı, şemayı ya da modeli değiştirince `npm run eval` da çalıştır: gerçek modele 20 istek gönderir, kullanım hakkı harcar.

## İnsan onayı isteyen alanlar
- Robota gönderilen baytlar, "doğrulandı" işareti ve durdurma mantığı
- API anahtarı, sunucunun dinlediği adres, dışarı giden veri
- `.githooks/` ve `scripts/verify.mjs` (kontrolü zayıflatan her değişiklik)
