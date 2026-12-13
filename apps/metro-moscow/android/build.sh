#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)/dist"
SDK="${METRO_SDK:-/tmp/metrotvsdk}"
BT="$SDK/android-15"
PLATFORM="$SDK/android-35/android.jar"
KEY_HOME="${METRO_KEY_HOME:-$HOME/.metro-tv-private}"
BUILD="$(mktemp -d)"
trap 'rm -rf -- "$BUILD"' EXIT
mkdir -p "$BUILD"/{classes,assets}
cp "$ROOT/Metro.html" "$BUILD/assets/"
if ! test -s res/drawable-nodpi/banner.png; then node branding.cjs; fi
"$BT/aapt2" compile --dir res -o "$BUILD/res.zip"
"$BT/aapt2" link -I "$PLATFORM" --manifest AndroidManifest.xml -A "$BUILD/assets" "$BUILD/res.zip" -o "$BUILD/raw.apk"
java -jar "$SDK/ecj.jar" -source 1.8 -target 1.8 -bootclasspath "$PLATFORM" -encoding utf-8 -proc:none -warn:-deprecation -d "$BUILD/classes" src/MetroActivity.java
"$BT/d8" --lib "$PLATFORM" --min-api 23 --output "$BUILD" "$BUILD"/classes/ru/nik360878/metromoscow/tv/*.class
(cd "$BUILD" && zip -q raw.apk classes.dex)
"$BT/zipalign" -f -p 4 "$BUILD/raw.apk" "$BUILD/aligned.apk"
umask 077
mkdir -p "$KEY_HOME"
if ! test -e "$KEY_HOME/metro.p12"; then
 openssl rand -base64 30 > "$KEY_HOME/pass"
 keytool -genkeypair -keystore "$KEY_HOME/metro.p12" -storetype PKCS12 -alias metro -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Metro Moscow TV" -storepass:file "$KEY_HOME/pass"
fi
"$BT/apksigner" sign --ks "$KEY_HOME/metro.p12" --ks-pass "file:$KEY_HOME/pass" --ks-key-alias metro --v4-signing-enabled false --out "$BUILD/Metro-TV.apk" "$BUILD/aligned.apk"
"$BT/apksigner" verify --verbose "$BUILD/Metro-TV.apk"
"$BT/zipalign" -c -p 4 "$BUILD/Metro-TV.apk"
unzip -p "$BUILD/Metro-TV.apk" assets/Metro.html | cmp "$ROOT/Metro.html" -
cp "$BUILD/Metro-TV.apk" "$ROOT/Metro-TV.apk"
"$BT/aapt" dump badging "$ROOT/Metro-TV.apk" |grep -E '^(package|sdkVersion|targetSdkVersion|launchable|leanback|uses-permission|application:)'
node package-installer.cjs
(cd "$ROOT/Hyundai-Install" && zip -q -X -FS "$ROOT/Metro-Hyundai-Setup.zip" Metro-TV.apk Hyundai.command Install.command Install-Windows.cmd Install.ps1 README.txt)
