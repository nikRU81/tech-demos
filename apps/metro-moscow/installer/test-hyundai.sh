#!/bin/bash
# Exercise the packaged script without any device or network access.
set -euo pipefail
cd "$(dirname "$0")"
export tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
printf 'test' > "$tmp/Metro-TV.apk"
hash=$(shasum -a 256 "$tmp/Metro-TV.apk")
sed -e "s/__APK_SHA256__/${hash%% *}/" -e "s|^adb=/opt/homebrew/bin/adb$|adb=./fake-adb|" Hyundai.command > "$tmp/run"
cd "$tmp"
grep -qx 'adb=./fake-adb' run
cat > fake-adb <<'ADB'
#!/bin/bash
set -eu
echo "$*" >>calls
[[ $1 = -P && $2 = 5039 ]] || exit 2
shift 2
[[ $* = "connect $addr:5555" ]] && exit 0
[[ $1 = -s && $2 = "$addr:5555" ]] || exit 2
shift 2
case "$*" in
  get-state) if [[ $mode = offline ]]; then echo offline; else echo device; fi ;;
  "shell getprop ro.product.model") if [[ $mode = wrong ]]; then echo Other; else echo H-LED55GU7003; fi ;;
  "shell cmd package resolve-activity "*) echo tv.home/.Home ;;
  "shell dumpsys activity activities")
    active=tv.home/.Home
    if grep -q 'am start' calls; then
      [[ $mode = crash ]] || active=ru.nik360878.metromoscow.tv/.MetroActivity
    elif [[ $mode = busy ]] || { [[ $mode = switched ]] && grep -q 'install -r' calls; }; then
      active=tv.game/.Flight
    fi
    echo "    mResumedActivity: ActivityRecord{abc u0 $active t2}" ;;
  "install -r Metro-TV.apk") echo Success ;;
  "shell dumpsys package "*) echo '    versionName=1.1-tv3' ;;
  "shell am start "*) echo 'Status: ok' ;;
  *) exit 2 ;;
esac
ADB
chmod +x fake-adb
export mode addr
for mode in invalid offline wrong busy switched crash success; do
  addr=10.0.0.123
  if [[ $mode = invalid ]]; then addr=10.0.0.256; fi
  : > calls
  rc=0
  printf '%s\n\n' "$addr" | bash run >out 2>&1 || rc=$?
  if [[ $mode = success ]]; then
    [[ $rc = 0 ]] && grep -q 'установлена и открыта' out || { cat out; exit 1; }
  else
    [[ $rc != 0 ]]
  fi
  case "$mode" in
    invalid) [[ ! -s calls ]] ;;
    offline|wrong|busy) if grep -qE 'install -r|am start' calls; then exit 1; fi ;;
    switched) grep -q 'install -r' calls; if grep -q 'am start' calls; then exit 1; fi ;;
    crash|success) grep -q 'am start' calls ;;
  esac
  echo "PASS $mode"
done
