import type { RenderOptions, SpecTableDocument } from '../domain/types.ts'
import { escapeHtml, escapeXml } from './escape.ts'
import { palette } from './tokens.ts'
import { standaloneHtml, svgRoot } from './document.ts'

export function renderTable(doc: SpecTableDocument, options: RenderOptions): { html: string; svg: string } {
  const colors = palette(options.ground, options.accent)
  const rowsHtml = doc.rows
    .map(
      (row) => `<tr data-metric="${row.id}">
        <td>${escapeHtml(row.parameter)}</td>
        <td class="num" data-direct-label="true">${escapeHtml(row.value)}</td>
        <td>${escapeHtml(row.unit)}</td>
        <td>${escapeHtml(row.note)}</td>
      </tr>`,
    )
    .join('\n')

  const table = `<table>
    <thead>
      <tr><th>Параметр</th><th class="num">Значение</th><th>Единица</th><th>Условие</th></tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>`

  const svgRows = doc.rows
    .map((row, index) => {
      const y = 128 + index * 52
      return `<text x="48" y="${y}" fill="${colors.ink}" font-size="14">${escapeXml(row.parameter)}</text>
        <text data-direct-label="true" data-metric="${row.id}" x="520" y="${y}" fill="${colors.ink}" font-size="14" text-anchor="end" style="font-variant-numeric:tabular-nums">${escapeXml(row.value)}</text>
        <text x="540" y="${y}" fill="${colors.secondary}" font-size="13">${escapeXml(row.unit)}</text>
        <text x="680" y="${y}" fill="${colors.secondary}" font-size="13">${escapeXml(row.note)}</text>
        <line x1="48" y1="${y + 16}" x2="912" y2="${y + 16}" stroke="${colors.hairline}" stroke-width="1"/>`
    })
    .join('\n')

  const svg = svgRoot(
    colors,
    `<text x="48" y="64" fill="${colors.ink}" font-size="20">${escapeXml(doc.title)}</text>
     <text x="48" y="100" fill="${colors.secondary}" font-size="12">Параметр</text>
     <text x="520" y="100" fill="${colors.secondary}" font-size="12" text-anchor="end">Значение</text>
     <text x="540" y="100" fill="${colors.secondary}" font-size="12">Единица</text>
     <text x="680" y="100" fill="${colors.secondary}" font-size="12">Условие</text>
     <line x1="48" y1="110" x2="912" y2="110" stroke="${colors.hairline}" stroke-width="1"/>
     ${svgRows}`,
  )

  if (options.subtraction === 'before') {
    const html = standaloneHtml({
      title: doc.title,
      palette: colors,
      noisy: true,
      body: `<div class="slide"><div class="card">
        <div class="kicker">SPEC SHEET</div>
        <h1>${escapeHtml(doc.title.toUpperCase())}</h1>
        ${table}
      </div></div>`,
    })
    return { html, svg }
  }

  const html = standaloneHtml({
    title: doc.title,
    palette: colors,
    noisy: false,
    body: `<div class="ground" data-family="native-table">
      <h1>${escapeHtml(doc.title)}</h1>
      ${table}
    </div>`,
  })
  return { html, svg }
}

export function tableMarkdown(doc: SpecTableDocument): string {
  const header = '| Параметр | Значение | Единица | Условие |\n| --- | ---: | --- | --- |'
  const rows = doc.rows
    .map((row) => `| ${row.parameter} | ${row.value} | ${row.unit} | ${row.note} |`)
    .join('\n')
  return `${header}\n${rows}`
}

export function tableHtmlFragment(doc: SpecTableDocument): string {
  const rows = doc.rows
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.parameter)}</td><td>${escapeHtml(row.value)}</td><td>${escapeHtml(row.unit)}</td><td>${escapeHtml(row.note)}</td></tr>`,
    )
    .join('')
  return `<table><thead><tr><th>Параметр</th><th>Значение</th><th>Единица</th><th>Условие</th></tr></thead><tbody>${rows}</tbody></table>`
}
