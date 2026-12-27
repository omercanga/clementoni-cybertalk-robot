#!/bin/sh
# Telefona kurulabilir deneme APK'sı üretir: cyber-talk.apk
# Android SDK proje dışında aranır: ANDROID_HOME ya da ~/Library/Android/sdk
set -eu
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -d "$ANDROID_HOME/platforms" ] || { echo "Android SDK bulunamadı: $ANDROID_HOME (bkz. README.md)"; exit 1; }
export JAVA_HOME="${ANDROID_JAVA_HOME:-$(/usr/libexec/java_home -v 21)}"
node scripts/build-www.mjs
npx cap sync android
# Güvenlik ağı: pakete anahtar sızmasın.
if grep -rqE 'AIza[0-9A-Za-z_-]{20,}' www; then echo "HATA: www içinde API anahtarı var"; exit 1; fi
(cd android && ./gradlew --quiet assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk cyber-talk.apk
echo "Hazır: cyber-talk.apk"
