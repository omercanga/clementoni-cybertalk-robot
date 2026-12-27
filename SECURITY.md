# Güvenlik

## Güven sınırları
| Sınır | Risk | Önlem |
|---|---|---|
| Tarayıcı ↔ yerel sunucu | Başka bir sitenin anahtarı harcaması | Yalnız `127.0.0.1`; `Host` ve `Origin` kontrolü; 16 KB gövde sınırı |
| Sunucu ↔ Gemini | Anahtarın sızması | Anahtar `.env` içinde, tarayıcıya gönderilmez, hata mesajına yazılmaz |
| Sunucu → Claude Code | Uygulamaya yazılan bir cümlenin bilgisayarda iş yaptırması | Araçlar, MCP, skill ve ayarlar kapalı; geçici klasörde çalışır; cümle komut satırına değil standart girdiye verilir; 25 sn sınırı |
| Model çıktısı → robot | Hatalı ya da yönlendirilmiş çıktı | Eylem beyaz listesi ve sınırlar (`validatePlan`) |
| Uygulama → robot | Bilinmeyen baytın istenmeyen etkisi | Yalnız kullanıcının doğruladığı komutlar; `0xFEBA` servisi istenmez, çünkü amacı bilinmiyor ve aygıt yazılımı güncelleme kanalı olabilir |
| Hareket | Masadan düşme, çarpma | Süre sınırı, her hareketten sonra dur, Esc tuşu, sekme gizlenince dur |

## Gizlilik
- Mikrofon kullanıldığında Chrome'un konuşma tanıması sesi Google'a gönderebilir. Yazıyla kullanımda ses gitmez.
- Cümleler ve son konuşma geçmişi seçilen modele gider: `claude` ise Anthropic'e (senin hesabınla, kullanım hakkından düşer), `gemini` ise Google'a. `offline` seçiliyse gitmez. Robotu çocuklar kullanacaksa bunu bilerek açın.
- Konuşma diske kaydedilmez.

## Kabul edilen riskler
- Aynı bilgisayardaki başka bir program yerel sunucuya istek atabilir.
- Bluetooth bağlantısı koparsa "dur" ulaşmayabilir; robot son komutu sürdürebilir. İlk denemeleri yerde yapın.
