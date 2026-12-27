# Bluetooth protokolü

## Bildiklerimiz
| Bilgi | Kaynak | Cyber Talk'ta doğrulandı mı? |
|---|---|---|
| BLE 4.1 kullanır | Cyber Talk kılavuzu | Üretici bilgisi |
| Hareketin 2 hızı var; süre saniye ya da sonsuz | Cyber Talk kılavuzu | Üretici bilgisi |
| LED: yanık, birlikte yanıp sönen, dönüşümlü | Cyber Talk kılavuzu | Üretici bilgisi |
| Servis `FFF3`, yazma kanalı `FFF5` | Cyber Robot ve Evolution projeleri | **Hayır** |
| 6 baytlık `58 …` komutları | [Giwi/iRobot](https://github.com/Giwi/iRobot) (Evolution) | **Hayır** |
| 7 baytlık ASCII komutlar, ör. ileri `31 32 44 30 53 2d 31` ("12D0S-1") | [CyberRobotBrain](https://github.com/prof18/CyberRobotBrain) (Cyber Robot) | **Hayır** |
| Dur `58 00 00 00 00 00` | Tahmin | **Hayır** |

## Robotla deneme sırası
Robot aynı anda tek cihaza bağlanır: telefondaki Clementoni uygulamasını kapat. Robotu yere koy, bir elin POWER düğmesinde olsun.

1. Uygulamada **Robota bağlan**, listeden robotu seç. **Laboratuvar** altındaki Bluetooth kaydında servisler görünür.
2. `FFF5` kanalı otomatik seçildiyse önce **Dur**'u, sonra **İleri, hız 1**'i dene.
3. Tepki yoksa ASCII adayını dene: İleri alanına `31324430532d31` yaz.
4. Çalışan komutu işaretle. "Dur"u ancak **hareket halindeki** robotu durdurduğunu gördüysen işaretle.
5. **Tam tur süresi**ni, robot bir turu tamamlayana kadar ayarla.

"Tanınan bir servis bulunamadı" hatası gelirse: Chrome'da `chrome://bluetooth-internals/#devices` sayfasını aç, robotu incele, servis UUID'sini **Ek servis UUID** alanına yaz ve yeniden bağlan.

## Adaylar çalışmazsa: resmi uygulamayı dinlemek
1. Android telefonda Geliştirici seçenekleri → **Bluetooth HCI izleme günlüğü**'nü aç, Bluetooth'u kapatıp aç.
2. Resmi Cyber Talk uygulamasıyla bağlan. Aralarda 5 saniye bekleyerek ve saatini not ederek gönder: ileri hız 1, dur, ileri hız 2, dur, geri, sol, sağ, üç LED efekti.
3. Geliştirici seçeneklerinden hata raporu al; `btsnoop_hci.log` dosyasını Wireshark'ta `btatt.opcode == 0x52 || btatt.opcode == 0x12` ile süz.
4. Yazma kanalını ve baytları Laboratuvar'a gir, dene, işaretle; bu dosyadaki tabloyu güncelle.

Günlük, telefondaki diğer Bluetooth trafiğini de içerir; depoya ekleme.
