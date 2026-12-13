$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
function Test-HomeAddress([string]$Address) {
    if ($Address -notmatch '^((?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}):(\d{1,5})$') {return $false}
    $portNum = [int]$Matches[2]
    foreach ($octet in $Matches[1].Split('.')) {if ([int]$octet -gt 255) {return $false}}
    return ($portNum -ge 1 -and $portNum -le 65535)
}
try {
    Write-Host 'Метро Москва · 1.1-tv4 · Android TV'
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath './Metro-TV.apk').Hash -ne '__APK_SHA256__') {throw 'Проверьте APK, контрольная сумма не совпала.'}
    $tool = Get-Command 'adb.exe' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($tool) { $adb = $tool.Source } else {
        $adb = Join-Path $PSScriptRoot 'platform-tools/adb.exe'
        if (!(Test-Path -LiteralPath $adb)) {
            Write-Host 'Загружаю официальные Android Platform Tools с dl.google.com…'
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile './platform.zip'
            Expand-Archive -LiteralPath './platform.zip' -DestinationPath $PSScriptRoot -Force
        }
    }
    & $adb start-server
    if ($LASTEXITCODE -ne 0) {throw 'Не запустился Android Debug Bridge.'}
    & $adb devices -l
    $choice = Read-Host 'Для нового сопряжения по Wi-Fi введите +, иначе нажмите Enter'
    if ($choice -eq '+') {
        $pairAddress = Read-Host 'IP:порт из окна сопряжения телевизора'
        if (!(Test-HomeAddress $pairAddress)) {throw 'Укажите локальный адрес IP:порт.'}
        & $adb pair $pairAddress
        if ($LASTEXITCODE -ne 0) {throw 'Сопряжение не удалось.'}
    }
    $target = Read-Host 'Введите IP:порт для подключения к ТВ или серийный номер из списка'
    if (!$target) {throw 'Устройство не выбрано.'}
    $serials = @(& $adb devices | ForEach-Object {if ($_ -match '^(\S+)\s+device$') {$Matches[1]}})
    if ($serials -notcontains $target) {
        if (!(Test-HomeAddress $target)) {throw 'Не найдено. Укажите локальный адрес IP:порт со страницы беспроводной отладки.'}
        & $adb connect $target
        Read-Host 'Подтвердите подключение на телевизоре, если он запросит разрешение, и нажмите Enter' | Out-Null
    }
    if ((& $adb -s $target get-state) -ne 'device') {throw 'Телевизор не подтвердил подключение.'}
    $brand = & $adb -s $target shell getprop ro.product.brand
    $model = & $adb -s $target shell getprop ro.product.model
    Write-Host "Устройство: $brand $model"
    if (!(& $adb -s $target shell pm list features | Select-String 'android\.software\.leanback|android\.hardware\.type\.television')) {throw 'Устройство не определилось как Android TV. Установка остановлена.'}
    if ((Read-Host 'Это ваш Hyundai? Для установки и запуска введите 1') -ne '1') {throw 'Отменено.'}
    & $adb -s $target install -r './Metro-TV.apk'
    if ($LASTEXITCODE -ne 0) {throw 'Установка не удалась. Проверьте сообщение телевизора.'}
    $pkg = 'ru.nik360878.metromoscow.tv'
    if (!(& $adb -s $target shell dumpsys package $pkg | Select-String 'versionName=1\.1-tv4')) {throw 'Версия не подтвердилась.'}
    $result = & $adb -s $target shell am start -W -n "$pkg/.MetroActivity"
    $result | Write-Host
    if (!($result -match 'Status: ok')) {throw 'Игра установлена, запуск не подтверждён. Откройте её через меню ТВ.'}
    Write-Host 'Android TV подтвердил установку и запуск «Метро Москва» 1.1-tv4.'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
