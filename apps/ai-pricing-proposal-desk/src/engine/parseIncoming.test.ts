import { describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { INCOMING_PACKAGES } from './corpus'
import { parseIncoming } from './parseIncoming'
import { diffContract } from './contractDiff'
import { splitClauses } from './rfpAnswer'

const dir = join(import.meta.dir, '../../public/documents')

describe('parseIncoming', () => {
  test('reads docx, pdf and txt packages and keeps contract terms extractable', async () => {
    for (const pack of INCOMING_PACKAGES) {
      const bytes = await readFile(join(dir, pack.fileName))
      const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      const text = await parseIncoming(pack.format, copy)
      expect(text.toLowerCase()).toContain('векторпром')
      expect(splitClauses(text).length).toBeGreaterThanOrEqual(5)
      expect(text.toLowerCase()).toContain('оплат')
    }
    const pdf = INCOMING_PACKAGES[1]!
    const pdfBytes = await readFile(join(dir, pdf.fileName))
    const pdfText = await parseIncoming(
      'pdf',
      pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength),
    )
    expect(diffContract(pdfText).length).toBeGreaterThan(0)
  })
})
