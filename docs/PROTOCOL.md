# Bluetooth protokolü

Bluetooth adı: **`XAuRobot`** (üretici kodu `0x2019`). UUID'lerin ortak öneki: `ab210776-333a-666b-2018-bdc2924135`.

Kanallar bizim robottan okundu (27 Aralık 2026). Anlamları, aynı UUID'leri kullanan RoboMaker START (`XStRobot`) için yazılmış [lego-robot-controller](https://github.com/sergeyzenchenko/lego-robot-controller) notlarından alındı.

| Kanal | Anlam | Biçim | Bizim robotta durum |
|---|---|---|---|
| `c1` | Motorlar | `[sol yön, hız, 00, sağ yön, hız, 00]`; yön 00 fren, 01 ileri, 02 geri | **Çalışıyor:** kullanıcı Laboratuvar denemelerinin sorunsuz olduğunu bildirdi (27 Aralık 2026); hız 1 ile 2 arasındaki fark ayrıca not edilmedi |
| `c2` | LED | 1 bayt: 01 sol, 02 sağ, 03 ikisi, 00 kapalı | **Çalışıyor:** değerler geri okundu, kullanıcı ışıkların yanıp söndüğünü gördü |
| `b1` | Düğme | bildirim | Denenmedi |
| `b2` | START'ta sensör akışı | bildirim | Yaklaşık 10 saniyede hiç bildirim gelmedi |
| `a3` | Robota ses: IMA ADPCM, 20 baytlık paketler, gerçek zaman hızında. Önce `c2`'ye `14`, bitince `10` | yazma | **Ses çıkıyor.** 4 kHz (8 kHz denemeleri kullanıcıya göre çok kötü). Bit sırası Laboratuvar'daki denemelerle seçilecek |
| `a4` | START'ta sensör ayarı | yazma | Bu robotta yok |
| `08000000-0001-11e1-ac36-0002a5d5c51b`, `40000000-…` | Robotun mikrofonu olabilir (varsayım) | bildirim | Denenmedi |

Notlar:
- START notlarına göre motorda ara hız yok (04–FF hepsi tam hız). Cyber Talk kılavuzu 2 hız diyor; hız 2 için `FF` yalnızca adaydır.
- Yanıp sönmeyi uygulama yapar: `03/00` gibi kareler 350 ms arayla gönderilir.
- Ses paketleri 10 ms arayla gider. Mac'te ölçüldü: tek tek 10 ms ve 5 ms aralıkta tampon taşmıyor, 4'lü kümelerde 300 paketin 213'ünde doluydu. Kayıp paket ADPCM'i bozar, o yüzden küme gönderilmez.
- Robot bağlıyken yayın yapmaz, yani listede görünmez. Aynı anda tek yerden bağlan.

## Doğrulama sırası
1. Robotu yere koy. Telefondaki Clementoni uygulamasını kapat.
2. **Robota bağlan** → `XAuRobot`. Listede yoksa robotu kapatıp aç.
3. **Laboratuvar**'da **LED yanık**'ı, sonra **İleri, hız 1**'i dene. Hareket denemesi 0,8 saniye sonra kendiliğinden "Dur" gönderir; robot gerçekten durduysa **Dur**'u da işaretle. Durmazsa POWER ile kapat.
4. Komutlar hazır işaretli gelir; yanlış çalışanın işaretini kaldır. Sol/sağ tersse iki satırın baytlarını değiştir.
5. **Tam tur süresi**ni, robot bir turu tamamlayana kadar ayarla.
