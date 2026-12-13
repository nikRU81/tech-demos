#!/bin/bash
# Рабочий Mac, Hyundai H-LED55GU7003 (Android 9). См. NIK-1854.
set -euo pipefail
cd "$(dirname "$0")"
trap 'if [ -t 0 ]; then printf "\nНажмите Enter для выхода. "; read -r _ || true; fi' EXIT
fail(){ printf '\n%s\n' "$*" >&2; exit 1; }
adb=/opt/homebrew/bin/adb
pkg=ru.nik360878.metromoscow.tv
echo 'Метро Москва · Hyundai H-LED55GU7003'
[ -x "$adb" ] || fail 'На этом Mac не найден /opt/homebrew/bin/adb. Установите Android Platform Tools через Homebrew.'
digest=$(shasum -a 256 Metro-TV.apk) || fail 'Распакуйте архив целиком.'
[ "${digest%% *}" = '__APK_SHA256__' ] || fail 'Контрольная сумма APK не совпадает.'
echo 'После завершения игры откройте главный экран ТВ. Оставьте VPN включённым.'
read -r -p 'Введите IPv4 из сетевых настроек Hyundai без порта и нажмите Enter для установки: ' ip
[[ "$ip" =~ ^(192\.168|10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}$ ]] || fail 'Нужен локальный IPv4 без порта.'
for octet in ${ip//./ }; do
  [[ "$octet" = 0 || "$octet" != 0* ]] && ((10#$octet <= 255)) || fail 'Проверьте IPv4.'
done
target="$ip:5555"
tv(){ "$adb" -P 5039 -s "$target" "$@"; }
connected(){ [ "$(tv get-state 2>/dev/null)" = device ]; }
"$adb" -P 5039 connect "$target" || true
if ! connected; then
  echo 'Если ТВ запросил отладку, подтвердите её для этого Mac. При отказе проверьте адрес и ADB на ТВ.'
  read -r -p 'Нажмите Enter для повторной проверки. ' _
  if ! connected; then "$adb" -P 5039 connect "$target" || true; fi
  connected || fail 'Связь не подтверждена. Проверьте доступ Терминала к локальной сети и настройки ТВ.'
fi
verify_model(){
  local model
  model=$(tv shell getprop ro.product.model | tr -d '\r')
  [ "$model" = H-LED55GU7003 ] || fail "Ожидался H-LED55GU7003. Получено: $model. Остановка."
}
verify_model
echo 'Подключён Hyundai H-LED55GU7003.'
# На Android 9 HOME определяется через Package Manager, без жёсткой привязки к версии YaOS.
home=$(tv shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME |
  tr -d '\r' | awk -F/ '/^[[:alnum:]_.]+\// {print $1}')
[[ "$home" =~ ^[[:alnum:]_.]+$ ]] || fail 'Не удалось определить домашний экран. Установка остановлена.'
foreground(){
  tv shell dumpsys activity activities | tr -d '\r' |
    awk '/mResumedActivity:/ {for (i=1;i<=NF;i++) if ($i ~ /^[[:alnum:]_.]+\//) {print $i}}'
}
on_home(){
  local top
  top=$(foreground) || return 1
  [[ "$top" = "$home/"* && "$top" != *$'\n'* ]]
}
on_home || fail 'Главный экран не активен. После завершения игры откройте главный экран ТВ и повторите установку.'
tv install -r Metro-TV.apk || fail 'Не удалось установить APK. Проверьте сообщение телевизора.'
tv shell dumpsys package "$pkg" | tr -d '\r' | grep -E '^[[:space:]]*versionName=1\.1-tv4$' || fail 'Не удалось подтвердить установленную версию.'
verify_model
on_home || fail 'Игра установлена. На ТВ открыто другое приложение. Запустите «Метро Москва» позже из меню ТВ.'
result=$(tv shell am start -W -n "$pkg/.MetroActivity")
printf '%s\n' "$result"
printf '%s\n' "$result" | grep -Ei '^Status: ok[[:space:]]*$' >/dev/null || fail 'Android не подтвердил запуск.'
sleep 2
case "$(foreground)" in
  "$pkg/.MetroActivity"|"$pkg/$pkg.MetroActivity") echo 'Метро Москва 1.1-tv4 установлена и открыта на Hyundai.' ;;
  *) fail 'Приложение установлено. Игра на экране не подтверждена.' ;;
esac
