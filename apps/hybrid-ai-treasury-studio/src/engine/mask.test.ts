import { describe, expect, test } from "bun:test"
import { createInitialSession } from "../state/session"
import { buildLexicon, sessionSecrets } from "./lexicon"
import { maskDocument, maskedPayloadLeaks, unmaskDocument } from "./mask"

describe("маскирование коммерческой тайны", () => {
  test("прячет ИНН и расчётный счёт и восстанавливает исходный текст", () => {
    const session = createInitialSession()
    const invoice = session.invoices[0]
    const masked = maskDocument(invoice.rawText, buildLexicon(session), "standard")
    expect(masked.masked).not.toContain(session.counterparties[0].inn)
    expect(masked.masked).not.toContain(session.counterparties[0].account)
    expect(masked.masked).toContain("[INN_")
    expect(masked.masked).toContain("[ACC_")
    expect(unmaskDocument(masked.masked, masked.tokens)).toBe(invoice.rawText)
    expect(maskedPayloadLeaks(masked.masked, sessionSecrets(session))).toEqual([])
  })

  test("строгий контур дополнительно маскирует суммы", () => {
    const session = createInitialSession()
    const invoice = session.invoices[0]
    const masked = maskDocument(invoice.rawText, buildLexicon(session), "strict")
    expect(masked.tokens.some((token) => token.kind === "AMT")).toBe(true)
    expect(unmaskDocument(masked.masked, masked.tokens)).toBe(invoice.rawText)
  })
})
