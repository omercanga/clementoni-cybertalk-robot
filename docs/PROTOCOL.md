# Bluetooth protokolü

Bluetooth adı: **`XAuRobot`** (üretici kodu `0x2019`). UUID'lerin ortak öneki: `ab210776-333a-666b-2018-bdc2924135`.

Kanallar bizim robottan okundu (27 Aralık 2026). Anlamları, aynı UUID'leri kullanan RoboMaker START (`XStRobot`) için yazılmış [lego-robot-controller](https://github.com/sergeyzenchenko/lego-robot-controller) notlarından alındı.

| Kanal | Anlam | Biçim | Bizim robotta durum |
|---|---|---|---|
| `c1` | Motorlar | `[sol yön, hız, 00, sağ yön, hız, 00]`; yön 00 fren, 01 ileri, 02 geri | **Çalışıyor:** kullanıcı Laboratuvar denemelerinin sorunsuz olduğunu bildirdi (27 Aralık 2026); hız 1 ile 2 arasındaki fark ayrıca not edilmedi |
| `c2` | LED | 1 bayt: 01 sol, 02 sağ, 03 ikisi, 00 kapalı | **Çalışıyor:** değerler geri okundu, kullanıcı ışıkların yanıp söndüğünü gördü |
| `b1` | Düğme | bildirim | Denenmedi |
| `b2` | START'ta sensör akışı | bildirim | Yaklaşık 10 saniyede hiç bildirim gelmedi |
| `a3` | Robota ses: IMA ADPCM, 20 baytlık paketler, gerçek zaman hızında. Önce `c2`'ye `14`, bitince `10` | yazma | **Çalışıyor,** ama konuşma zor anlaşılıyor |
| `a4` | START'ta sensör ayarı | yazma | Bu robotta yok |
| `08000000-0001-11e1-ac36-0002a5d5c51b`, `40000000-…` | Robotun mikrofonu olabilir (varsayım) | bildirim | Denenmedi |

Notlar:
- START notlarına göre motorda ara hız yok (04–FF hepsi tam hız). Cyber Talk kılavuzu 2 hız diyor; hız 2 için `FF` yalnızca adaydır.
- Yanıp sönmeyi uygulama yapar: `03/00` gibi kareler 350 ms arayla gönderilir.
- **Ses, Mac mikrofonuyla ölçüldü:**
  - Standart IMA ADPCM, ilk örnek düşük 4 bitte (kayan tonda beklenen frekanstaki enerji %88; ters sırada %39).
  - Çalma hızı yaklaşık 3910 örnek/sn. Robot çalmaya yaklaşık 0,5 sn biriktirdikten sonra başlar; `10` yazıldıktan sonra da tamponu (yaklaşık 0,5 sn) çalmaya devam eder.
  - Ses sırasında LED için `14 | led` yazmak sesi bozmaz.
  - Hoparlör 800-900 Hz'te çınlar, 500 Hz bundan yaklaşık 35 dB zayıf. `clarify()` bunu dengeler.
  - Müzik: 660-785 Hz notalar 1300-1570 Hz'tekilerden yaklaşık 3 kat güçlü kaydedildi; şarkılar bu yüzden 494-932 Hz'e taşınır.
  - Konuşma kullanıcıya göre anlaşılmıyor. Konuşma tanımayla yapılan ölçümler **kesin değil:** kayıtlara odadaki sesler karıştı, Mac hoparlörüyle yapılan kontrol bile 0,69 aldı. Tekrarlamak için sessiz oda ve kontrol kaydı gerekir.
- Ses paketleri tek tek gider. 4'lü kümelerde Mac'in tamponu 300 paketin 213'ünde doluydu; kayıp paket ADPCM'i bozar.
- Robot bağlıyken yayın yapmaz, yani listede görünmez. Aynı anda tek yerden bağlan.

## Doğrulama sırası
1. Robotu yere koy. Telefondaki Clementoni uygulamasını kapat.
2. **Robota bağlan** → `XAuRobot`. Listede yoksa robotu kapatıp aç.
3. **Laboratuvar**'da **LED yanık**'ı, sonra **İleri, hız 1**'i dene. Hareket denemesi 0,8 saniye sonra kendiliğinden "Dur" gönderir; robot gerçekten durduysa **Dur**'u da işaretle. Durmazsa POWER ile kapat.
4. Komutlar hazır işaretli gelir; yanlış çalışanın işaretini kaldır. Sol/sağ tersse iki satırın baytlarını değiştir.
5. **Tam tur süresi**ni, robot bir turu tamamlayana kadar ayarla.
