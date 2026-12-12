import { readFileSync, writeFileSync, readdirSync } from 'node:fs'

function dataUrl(path: string) {
  const mime: Record<string, string> = {
    woff2: 'font/woff2',
    woff: 'font/woff',
    webp: 'image/webp',
    jpg: 'image/jpeg',
    svg: 'image/svg+xml',
  }
  return 'data:' + mime[path.split('.').at(-1)!] + ';base64,' + readFileSync('dist' + path).toString('base64')
}

// Fold the local Vite build into one file for browsers that restrict file:// imports.
const html = readFileSync('dist/index.html', 'utf8')
const script = html.match(/<script[^>]+src="([^"]+)"/)![1]
const stylesheet = html.match(/<link[^>]+href="([^"]+\.css)"/)![1]
const result = await Bun.build({ entrypoints: ['dist' + script], target: 'browser', minify: true })
if (!result.success) throw new AggregateError(result.logs, 'Offline bundle failed')
const js = (await result.outputs[0].text()).replaceAll('</script', '<\\/script')
const css = readFileSync('dist' + stylesheet, 'utf8').replace(
  /url\(["']?(\/assets\/[^)"']+)["']?\)/g,
  (_, path) => 'url(' + dataUrl(path) + ')',
)
const paths = [
  '/mark.svg',
  ...readdirSync('dist/scenery')
    .filter((f) => !f.startsWith('.'))
    .map((f) => '/scenery/' + f),
]
const images = Object.fromEntries(paths.map((path) => [path, dataUrl(path)]))
const standalone = html
  .replace(/<link [^>]+>/g, '')
  .replace(/<script[^>]*><\/script>/g, '')
  .replace(
    '</head>',
    () => '<link rel="icon" href="' + images['/mark.svg'] + '"><style>' + css + '</style></head>',
  )
  .replace(
    '</body>',
    () =>
      '<script type="module">globalThis.orbitaFiles=' +
      JSON.stringify(images) +
      ';\n' +
      js +
      '</script></body>',
  )
writeFileSync('dist/Орбита.html', standalone)
console.log('Готова автономная игра dist/Орбита.html')
