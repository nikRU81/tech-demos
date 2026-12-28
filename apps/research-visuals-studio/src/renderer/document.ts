import type { Palette } from './tokens.ts'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../domain/types.ts'
import { escapeHtml } from './escape.ts'

export function standaloneHtml(options: {
  title: string
  palette: Palette
  body: string
  noisy: boolean
}): string {
  const { title, palette, body, noisy } = options
  const chrome = noisy
    ? `
      .slide { width: ${CANVAS_WIDTH}px; height: ${CANVAS_HEIGHT}px; background: linear-gradient(180deg, #eef2ff, #ffffff); padding: 18px; box-sizing: border-box; }
      .card { background: #ffffff; border-radius: 16px; box-shadow: 0 18px 40px rgba(15, 23, 42, 0.18); padding: 16px 18px; height: 100%; box-sizing: border-box; }
      .kicker { font: 700 11px/1.2 sans-serif; letter-spacing: 0.14em; text-transform: uppercase; color: #2563eb; }
      h1 { font: 700 22px/1.2 sans-serif; margin: 6px 0 12px; color: #0f172a; }
      .legend { display: flex; gap: 12px; font: 12px sans-serif; color: #334155; }
      .swatch { width: 10px; height: 10px; border-radius: 99px; display: inline-block; }
    `
    : `
      html, body { margin: 0; background: ${palette.ground}; }
      .ground { width: ${CANVAS_WIDTH}px; height: ${CANVAS_HEIGHT}px; background: ${palette.ground}; color: ${palette.ink}; position: relative; overflow: hidden; }
      .ground > svg { position: absolute; inset: 0; }
      h1 { position: relative; z-index: 1; font: 500 20px/1.25 "Helvetica Neue", Helvetica, Arial, sans-serif; margin: 28px 36px 0; color: ${palette.ink}; font-variant-numeric: tabular-nums; }
      .sub { font: 400 12px/1.4 "Helvetica Neue", Helvetica, Arial, sans-serif; color: ${palette.secondary}; font-variant-numeric: tabular-nums; }
      table { border-collapse: collapse; width: calc(100% - 72px); margin: 18px 36px 0; font: 400 13px/1.35 "Helvetica Neue", Helvetica, Arial, sans-serif; font-variant-numeric: tabular-nums; }
      th, td { text-align: left; padding: 8px 18px 8px 0; border-bottom: 1px solid ${palette.hairline}; color: ${palette.ink}; }
      th { color: ${palette.secondary}; font-weight: 500; }
      td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; padding-right: 20px; width: 88px; }
    `

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8"/>
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: ${noisy ? '#eef2ff' : palette.ground}; }
    body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-variant-numeric: tabular-nums; }
    ${chrome}
  </style>
</head>
<body>
${body}
</body>
</html>`
}

export function svgRoot(palette: Palette, inner: string, title?: string): string {
  const heading = title
    ? `<text x="36" y="48" fill="${palette.ink}" font-size="20">${title}</text>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" viewBox="0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif">
  <rect width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}" fill="${palette.ground}"/>
  ${heading}
  ${inner}
</svg>`
}
