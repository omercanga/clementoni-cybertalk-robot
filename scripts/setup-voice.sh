#!/bin/sh
# Doğal Türkçe sesi (Piper) proje içindeki .voice klasörüne kurar. Yaklaşık 63 MB model indirir.
# Ses modeli lisansı CC BY-NC-SA 4.0: ticari kullanım yok.
set -e
cd "$(dirname "$0")/.."
python3 -m venv .voice
.voice/bin/pip -q install piper-tts==1.9.2
.voice/bin/python -m piper.download_voices --data-dir .voice tr_TR-dfki-medium
echo "Hazır. Uygulamayı yeniden başlat."
