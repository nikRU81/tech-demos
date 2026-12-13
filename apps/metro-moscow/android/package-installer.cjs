const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')

const dist = path.join(__dirname, '../dist')
const apk = path.join(dist, 'Metro-TV.apk')
const target = path.join(dist, 'Hyundai-Install')
const hash = createHash('sha256').update(fs.readFileSync(apk)).digest('hex')
fs.mkdirSync(target, {recursive: true})
fs.copyFileSync(apk, path.join(target, 'Metro-TV.apk'))
for (const file of ['Hyundai.command', 'Install.command', 'Install-Windows.cmd', 'Install.ps1', 'README.txt']) {
  const template = fs.readFileSync(path.join(__dirname, '../installer', file), 'utf8')
  fs.writeFileSync(path.join(target, file), template.replaceAll('__APK_SHA256__', hash))
}
fs.chmodSync(path.join(target, 'Install.command'), 0o755)
fs.chmodSync(path.join(target, 'Hyundai.command'), 0o755)
console.log('Metro-TV.apk SHA256', hash)
