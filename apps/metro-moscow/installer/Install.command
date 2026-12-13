#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
trap 'if [ -t 0 ]; then printf "\nНажмите Enter для выхода. "; read -r _ || true; fi' EXIT
fail(){ printf '\n%s\n' "$*" >&2; exit 1; }
echo 'Метро Москва · 1.1-tv3 · Android TV'
hash='__APK_SHA256__'
if command -v shasum >/dev/null; then digest=$(shasum -a 256 Metro-TV.apk); else digest=$(sha256sum Metro-TV.apk); fi
[ "${digest%% *}" = "$hash" ] || fail 'Файл игры изменён. Распакуйте архив ещё раз.'
if command -v adb >/dev/null; then adb=$(command -v adb)
elif [ -x ./platform-tools/adb ]; then adb=./platform-tools/adb
else
 case "$(uname -s)" in Darwin) os=darwin;; Linux) os=linux;; *) fail 'Нужна macOS или Linux.';; esac
 echo 'Загружаю официальные Android Platform Tools с dl.google.com…'
 curl -fLSs --proto '=https' --proto-redir '=https' "https://dl.google.com/android/repository/platform-tools-latest-$os.zip" -o platform.zip || fail 'Не удалось загрузить Android Platform Tools.'
 unzip -oq platform.zip 'platform-tools/*' || fail 'Не удалось распаковать инструменты.'
 adb=./platform-tools/adb
fi
"$adb" start-server
echo 'Доступные устройства:'
"$adb" devices -l
local_addr(){
 local address="$1"
 if [[ "$address" =~ ^(192\.168|10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}:[0-9]{1,5}$ ]]; then
  local port="${address##*:}" part
  local ip="${address%:*}"
  for part in ${ip//./ }; do ((10#$part <= 255)) || return 1; done
  ((10#$port >= 1 && 10#$port <= 65535))
 else return 1; fi
}
echo 'Для нового сопряжения по Wi-Fi введите +, иначе нажмите Enter.'
read -r choice
if [ "$choice" = '+' ]; then
 read -r -p 'Адрес IP:порт из окна сопряжения телевизора: ' pair
 local_addr "$pair" || fail 'Укажите локальный адрес IP:порт.'
 "$adb" pair "$pair" || fail 'Сопряжение не удалось.'
fi
read -r -p 'Введите адрес IP:порт для подключения к ТВ или серийный номер из списка: ' target
[ -n "$target" ] || fail 'Устройство не выбрано.'
if ! "$adb" devices | awk -v key="$target" '$1==key && $2=="device" {found=1} END{exit !found}'; then
 local_addr "$target" || fail 'Устройство не найдено. Для Wi-Fi укажите адрес IP:порт со страницы беспроводной отладки.'
 "$adb" connect "$target"
 echo 'Если на ТВ появится запрос, разрешите подключение с этого компьютера. Затем нажмите Enter.'
 read -r _
fi
tv(){ "$adb" -s "$target" "$@"; }
[ "$(tv get-state 2>/dev/null)" = device ] || fail 'Телевизор не подтвердил подключение.'
brand=$(tv shell getprop ro.product.brand)
model=$(tv shell getprop ro.product.model)
echo "Устройство: $brand $model"
tv shell pm list features | grep -Eq 'android.software.leanback|android.hardware.type.television' || fail 'Устройство не определилось как Android TV. Установка остановлена.'
read -r -p 'Это ваш Hyundai? Для установки и запуска введите 1: ' ok
[ "$ok" = 1 ] || fail 'Отменено.'
tv install -r Metro-TV.apk || fail 'Не удалось установить APK. Проверьте сообщение телевизора.'
pkg=ru.nik360878.metromoscow.tv
tv shell dumpsys package "$pkg" | grep -F 'versionName=1.1-tv3' || fail 'Версия установленного приложения не подтвердилась.'
result=$(tv shell am start -W -n "$pkg/.MetroActivity")
echo "$result"
echo "$result" | grep -qi 'Status: ok' || fail 'Игра установлена. Запуск не подтверждён, откройте «Метро Москва» в меню ТВ.'
echo 'Android TV подтвердил установку и запуск «Метро Москва» 1.1-tv3.'
