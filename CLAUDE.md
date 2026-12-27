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

## Kanıtın sınırı
`verify` simülatör, sahte Bluetooth ve sahte Gemini kullanır. Gerçek robot ya da gerçek Gemini hakkında kanıt değildir; bunları ayrıca söyle.

## İnsan onayı isteyen alanlar
- Robota gönderilen baytlar, "doğrulandı" işareti ve durdurma mantığı
- API anahtarı, sunucunun dinlediği adres, dışarı giden veri
- `.githooks/` ve `scripts/verify.mjs` (kontrolü zayıflatan her değişiklik)
