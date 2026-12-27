# Ürün

Oyuncak robotu konuşarak yönetmek: kullanıcı Türkçe ya da İngilizce bir cümle söyler, robot hareket eder, ışık yakar, müzik çalar ve asistan kısa bir cevap verir.

## Kapsam dışı (şimdilik)
- iPhone uygulaması ve uygulama mağazaları
- Robotun mikrofonunu kullanmak (seni bilgisayarın ya da telefonun mikrofonu dinler)
- Kullanıcı hesabı, bulut kaydı, uzaktan erişim
- Robotun aygıt yazılımını değiştirmek

## Ölçülebilir hedefler
| Hedef | Nasıl ölçülür |
|---|---|
| "Etrafında dön" bir tam tur döndürür (±25°) | e2e, simülatör |
| "Dur" 300 ms içinde hareketi keser, modele sormaz | e2e |
| Her hareket "dur" komutuyla biter | birim + e2e |
| Bağlıyken sohbetteki hareket ve ışık doğrudan robota gider | e2e, sahte robot |
| Doğrulanmamış komut robota asistan tarafından gönderilmez | birim + e2e |
| Model 20 örnek cümlenin en az 18'ini doğru eyleme çevirir | `npm run eval` (gerçek model) |
| Yapay zekâ yoksa temel Türkçe ve İngilizce komutlar çalışır | birim + e2e |
| Her hata ne yapılacağını söyler; her an 4 öneri görünür | e2e |
| 375 px genişlikte her şey tek ekrana sığar | e2e |
| Android yolu anahtar girişinden robot baytına kadar çalışır | e2e, sahte eklentiler |

## Yol haritası
1. **Simülatör + sohbet + sahte Bluetooth** (bu sürüm)
2. **Gerçek robot:** protokolü bul, Laboratuvar'da doğrula. Çıkış: ileri, dön, dur ve LED gerçek robotta 10/10 çalışır.
3. **Gerçek model:** önce Claude, sonra Gemini `npm run eval` sınavını geçer.
4. **Android:** aynı `public/` çekirdeği Capacitor ile paketlenir. Çıkış: 2. adımdaki hareketler gerçek telefondan çalışır.
