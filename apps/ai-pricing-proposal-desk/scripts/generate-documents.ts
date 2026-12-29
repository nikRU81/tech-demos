import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, Packer, Paragraph, TextRun } from 'docx'
import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { INCOMING_PACKAGES } from '../src/engine/corpus.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'documents')

async function writeDocx(text: string, fileName: string) {
  const doc = new Document({
    sections: [
      {
        children: text.split('\n').map(
          (line) =>
            new Paragraph({
              children: [new TextRun(line.length > 0 ? line : ' ')],
            }),
        ),
      },
    ],
  })
  const buffer = await Packer.toBuffer(doc)
  await writeFile(join(outDir, fileName), buffer)
}

async function writePdf(text: string, fileName: string) {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const fontBytes = await Bun.file('/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf').arrayBuffer()
  const font = await pdf.embedFont(fontBytes)
  const pageSize: [number, number] = [595, 842]
  let page = pdf.addPage(pageSize)
  let y = 800
  const lines = text.split('\n')
  for (const line of lines) {
    const wrapped = wrap(line, 86)
    for (const part of wrapped) {
      if (y < 48) {
        page = pdf.addPage(pageSize)
        y = 800
      }
      page.drawText(part.length > 0 ? part : ' ', {
        x: 48,
        y,
        size: 11,
        font,
        color: rgb(0.1, 0.12, 0.16),
      })
      y -= 16
    }
  }
  const bytes = await pdf.save()
  await writeFile(join(outDir, fileName), bytes)
}

function wrap(line: string, width: number): string[] {
  if (line.length <= width) return [line]
  const words = line.split(' ')
  const rows: string[] = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length > width) {
      if (current) rows.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) rows.push(current)
  return rows
}

await mkdir(outDir, { recursive: true })
for (const pack of INCOMING_PACKAGES) {
  switch (pack.format) {
    case 'docx':
      await writeDocx(pack.text, pack.fileName)
      break
    case 'pdf':
      await writePdf(pack.text, pack.fileName)
      break
    case 'txt':
      await writeFile(join(outDir, pack.fileName), pack.text, 'utf8')
      break
    default: {
      const exhaustive: never = pack.format
      throw new Error(String(exhaustive))
    }
  }
}

console.log(`wrote ${INCOMING_PACKAGES.length} documents to ${outDir}`)
