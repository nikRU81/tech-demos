import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import type { AnswerDraft, Clause } from './rfpAnswer'
import type { Discrepancy } from './contractDiff'
import type { IncomingPackage } from './corpus'
import { COMPANY_NAME } from './catalog'

export async function buildResponseDocx(input: {
  pack: IncomingPackage
  clauses: readonly Clause[]
  answers: readonly AnswerDraft[]
  discrepancies: readonly Discrepancy[]
}): Promise<Blob> {
  const approved = input.answers.filter((answer) => answer.status === 'утверждён')
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun(`Ответ на ${input.pack.title}`)],
    }),
    new Paragraph({
      children: [new TextRun(`${COMPANY_NAME} · ${input.pack.counterparty}`)],
    }),
  ]

  for (const answer of approved) {
    const clause = input.clauses.find((item) => item.id === answer.clauseId)
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [new TextRun(clause?.title ?? answer.clauseId)],
      }),
      new Paragraph({ children: [new TextRun(answer.text)] }),
    )
    for (const citation of answer.citations) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Источник: ${citation.proposalId}, ${citation.year}. ${citation.excerpt}`,
              italics: true,
            }),
          ],
        }),
      )
    }
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun('Замечания к условиям договора')],
    }),
  )
  for (const row of input.discrepancies) {
    children.push(
      new Paragraph({
        children: [
          new TextRun(
            `${row.label}: ${row.incoming}. Стандарт: ${row.standard}. Правка: ${row.redline}`,
          ),
        ],
      }),
    )
  }

  const doc = new Document({
    sections: [{ children }],
  })
  return Packer.toBlob(doc)
}
