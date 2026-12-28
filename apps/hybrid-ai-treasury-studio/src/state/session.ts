import {
  budgets,
  counterparties,
  debtors,
  defaultRoi,
  entities,
  HOLDING_NAME,
  incomingPayments,
  invoices,
} from "../domain/seed"
import type {
  Guardrails,
  MatchStrategy,
  ModuleId,
  RoiInputs,
  TreasurySession,
} from "../domain/types"
import { applyMatch, buildLetter, matchPartialPayment } from "../engine/ar"
import { buildForecast, placeOvernight } from "../engine/cashflow"
import { approveInvoice, rejectInvoice, retrainFromInvoice } from "../engine/hitl"
import { recomputeInvoices, runPipeline } from "../engine/pipeline"
import { presetInputs } from "../engine/roi"

export type SessionAction =
  | { type: "select_module"; module: ModuleId }
  | { type: "select_invoice"; invoiceId: string }
  | { type: "select_debtor"; debtorId: string }
  | { type: "select_payment"; paymentId: string }
  | { type: "set_custom_text"; text: string }
  | { type: "run_selected_pipeline" }
  | { type: "run_custom_pipeline" }
  | { type: "set_guardrails"; guardrails: Partial<Guardrails> }
  | { type: "approve"; invoiceId: string }
  | { type: "reject"; invoiceId: string }
  | { type: "retrain"; invoiceId: string }
  | { type: "place_overnight" }
  | { type: "match_payment"; strategy: MatchStrategy }
  | { type: "letter"; kind: "reminder" | "claim" }
  | { type: "toggle_stop"; debtorId: string }
  | { type: "boost_collection"; debtorId: string }
  | { type: "set_roi"; patch: Partial<RoiInputs> }
  | { type: "set_preset"; preset: RoiInputs["preset"] }

function stamp(): string {
  return new Date().toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function audit(session: TreasurySession, message: string): TreasurySession["audit"] {
  return [{ id: `aud-${session.audit.length + 1}`, at: stamp(), message }, ...session.audit].slice(0, 50)
}

export function createInitialSession(): TreasurySession {
  const base: TreasurySession = {
    holdingName: HOLDING_NAME,
    entities,
    counterparties,
    budgets,
    invoices,
    debtors,
    incomingPayments,
    rules: [],
    guardrails: {
      minConfidence: 0.86,
      unsignedLimitRub: 2_000_000,
      maskStrictness: "standard",
    },
    audit: [
      {
        id: "aud-0",
        at: stamp(),
        message: "Сессия казначейства открыта. Контур маскирования активен.",
      },
    ],
    openingCashRub: 62_400_000,
    minBufferRub: 18_000_000,
    overnightRate: 0.16,
    placements: [],
    roi: defaultRoi,
    selectedInvoiceId: "inv-08",
    selectedDebtorId: "d02",
    selectedPaymentId: "pay-01",
    customDocumentText: "",
    lastPipeline: null,
    lastMatch: null,
    lastLetter: "",
    lastLetterKind: null,
    matchedPaymentIds: [],
    activeModule: "neuro",
  }
  const recomputed = { ...base, invoices: recomputeInvoices(base) }
  return {
    ...recomputed,
    lastPipeline: runPipeline(
      recomputed,
      recomputed.invoices.find((item) => item.id === "inv-08") ?? recomputed.invoices[0],
    ),
  }
}

export function sessionReducer(session: TreasurySession, action: SessionAction): TreasurySession {
  switch (action.type) {
    case "select_module":
      return { ...session, activeModule: action.module }
    case "select_invoice": {
      const invoice = session.invoices.find((item) => item.id === action.invoiceId)
      return {
        ...session,
        selectedInvoiceId: action.invoiceId,
        lastPipeline: invoice ? runPipeline(session, invoice) : session.lastPipeline,
      }
    }
    case "select_debtor":
      return { ...session, selectedDebtorId: action.debtorId, lastLetter: "", lastLetterKind: null }
    case "select_payment":
      return { ...session, selectedPaymentId: action.paymentId }
    case "set_custom_text":
      return { ...session, customDocumentText: action.text }
    case "run_selected_pipeline": {
      const invoice = session.invoices.find((item) => item.id === session.selectedInvoiceId)
      if (!invoice) return session
      return { ...session, lastPipeline: runPipeline(session, invoice) }
    }
    case "run_custom_pipeline": {
      const invoice = session.invoices.find((item) => item.id === session.selectedInvoiceId) ?? session.invoices[0]
      const text = session.customDocumentText.trim() || invoice.rawText
      return { ...session, lastPipeline: runPipeline(session, invoice, text) }
    }
    case "set_guardrails": {
      const next = {
        ...session,
        guardrails: { ...session.guardrails, ...action.guardrails },
      }
      const recomputed = { ...next, invoices: recomputeInvoices(next) }
      const invoice = recomputed.invoices.find((item) => item.id === recomputed.selectedInvoiceId)
      return {
        ...recomputed,
        lastPipeline: invoice ? runPipeline(recomputed, invoice) : recomputed.lastPipeline,
        audit: audit(recomputed, "Пороги guardrails обновлены, очередь пересчитана."),
      }
    }
    case "approve": {
      const next = approveInvoice(session, action.invoiceId)
      return { ...next, audit: audit(next, `Контролёр утвердил ${action.invoiceId}.`) }
    }
    case "reject": {
      const next = rejectInvoice(session, action.invoiceId)
      return { ...next, audit: audit(next, `Контролёр отклонил ${action.invoiceId}.`) }
    }
    case "retrain": {
      const next = retrainFromInvoice(session, action.invoiceId)
      const invoice = next.invoices.find((item) => item.id === action.invoiceId)
      return {
        ...next,
        lastPipeline: invoice ? runPipeline(next, invoice) : next.lastPipeline,
        audit: audit(next, `Правило добавлено по кейсу ${action.invoiceId}. Очередь и STP пересчитаны.`),
      }
    }
    case "place_overnight": {
      const placement = placeOvernight(session)
      if (!placement) return session
      const next = { ...session, placements: [...session.placements, placement] }
      const forecast = buildForecast(next)
      return {
        ...next,
        audit: audit(
          next,
          `Свободный остаток ${placement.amountRub} руб. размещён в овернайт. Доход ${placement.yieldRub} руб. Остаток горизонта ${forecast.minClosingRub} руб.`,
        ),
      }
    }
    case "match_payment": {
      const payment = session.incomingPayments.find((item) => item.id === session.selectedPaymentId)
      const debtor = session.debtors.find((item) => item.id === (payment?.debtorId ?? session.selectedDebtorId))
      if (!payment || !debtor || session.matchedPaymentIds.includes(payment.id)) return session
      const match = matchPartialPayment(payment, debtor, action.strategy)
      const creditedRub = payment.amountRub - match.unmatchedRub
      const debtors = session.debtors.map((item) => (item.id === debtor.id ? applyMatch(item, match) : item))
      const updated = debtors.find((item) => item.id === debtor.id) ?? debtor
      return {
        ...session,
        lastMatch: match,
        debtors,
        selectedDebtorId: debtor.id,
        openingCashRub: session.openingCashRub + creditedRub,
        matchedPaymentIds: [...session.matchedPaymentIds, payment.id],
        lastLetter: session.lastLetterKind ? buildLetter(updated, session.lastLetterKind) : session.lastLetter,
        audit: audit(session, `Частичная оплата ${payment.id} разнесена стратегией ${action.strategy}. На счёт зачислено ${creditedRub} руб.`),
      }
    }
    case "letter": {
      const debtor = session.debtors.find((item) => item.id === session.selectedDebtorId)
      if (!debtor) return session
      return {
        ...session,
        lastLetter: buildLetter(debtor, action.kind),
        lastLetterKind: action.kind,
      }
    }
    case "toggle_stop": {
      return {
        ...session,
        debtors: session.debtors.map((item) =>
          item.id === action.debtorId ? { ...item, stopShipment: !item.stopShipment } : item,
        ),
        audit: audit(session, `Стоп-отгрузка переключена для ${action.debtorId}.`),
      }
    }
    case "boost_collection": {
      return {
        ...session,
        debtors: session.debtors.map((item) =>
          item.id === action.debtorId
            ? {
                ...item,
                collectionRate: Math.min(0.98, Number((item.collectionRate + 0.08).toFixed(2))),
                expectedCollectionWeek: Math.max(0, item.expectedCollectionWeek - 1),
              }
            : item,
        ),
        audit: audit(session, `Ожидаемый сбор ДЗ ускорен для ${action.debtorId}. Прогноз пересчитан.`),
      }
    }
    case "set_roi":
      return { ...session, roi: { ...session.roi, ...action.patch, preset: "custom" } }
    case "set_preset":
      return { ...session, roi: presetInputs(action.preset, session.roi) }
    default: {
      const exhaustive: never = action
      return exhaustive
    }
  }
}
