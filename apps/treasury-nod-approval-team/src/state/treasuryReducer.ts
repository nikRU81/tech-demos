import { defaultPayments, defaultRules } from '@/domain/seed'
import type { AuditEntry, TreasuryAction, TreasuryWorkspaceState, TreasuryRule } from '@/domain/types'
import { recomputeWorkspace } from '@/engine/orchestrator'

function nowLabel(): string {
  return new Date().toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function withAudit(state: TreasuryWorkspaceState, message: string): AuditEntry[] {
  return [
    {
      id: `audit-${state.auditLog.length + 1}`,
      at: nowLabel(),
      message,
    },
    ...state.auditLog,
  ].slice(0, 40)
}

function rebuild(state: TreasuryWorkspaceState): TreasuryWorkspaceState {
  const { evaluations, forecast } = recomputeWorkspace(state.payments, state.rules)
  return { ...state, evaluations, forecast }
}

export function createInitialState(): TreasuryWorkspaceState {
  const rules = defaultRules()
  const payments = defaultPayments()
  const { evaluations, forecast } = recomputeWorkspace(payments, rules)
  return {
    rules,
    payments,
    evaluations,
    forecast,
    auditLog: [
      {
        id: 'audit-0',
        at: nowLabel(),
        message: 'Загружена очередь платежей группы на согласование',
      },
    ],
    selectedPaymentId: null,
    plantFilter: 'all',
  }
}

export function treasuryReducer(
  state: TreasuryWorkspaceState,
  action: TreasuryAction,
): TreasuryWorkspaceState {
  switch (action.type) {
    case 'toggle_rule': {
      const rules = state.rules.map((r) =>
        r.id === action.ruleId ? { ...r, active: !r.active } : r,
      )
      const rule = rules.find((r) => r.id === action.ruleId)
      return rebuild({
        ...state,
        rules,
        auditLog: withAudit(
          state,
          rule
            ? `Правило «${rule.label}» ${rule.active ? 'включено' : 'отключено'}`
            : 'Изменение правил',
        ),
      })
    }
    case 'add_rule': {
      let rules = state.rules
      if (action.rule.kind === 'min_cash_buffer') {
        rules = rules.map((r) =>
          r.kind === 'min_cash_buffer' ? { ...r, active: false } : r,
        )
      }
      if (state.rules.some((r) => r.id === action.rule.id)) {
        return rebuild({
          ...state,
          rules: rules.map((r) => (r.id === action.rule.id ? { ...action.rule, active: true } : r)),
          auditLog: withAudit(state, `Обновлено правило «${action.rule.label}»`),
        })
      }
      return rebuild({
        ...state,
        rules: [...rules, action.rule],
        auditLog: withAudit(state, `Добавлено правило «${action.rule.label}»`),
      })
    }
    case 'approve': {
      const payments = state.payments.map((p) =>
        p.invoice.id === action.paymentId
          ? { ...p, decision: 'approved' as const, shiftToWeek: p.shiftToWeek }
          : p,
      )
      const inv = state.payments.find((p) => p.invoice.id === action.paymentId)?.invoice
      return rebuild({
        ...state,
        payments,
        auditLog: withAudit(
          state,
          inv ? `Одобрен платёж ${inv.invoiceNumber} (${inv.vendor})` : 'Одобрен платёж',
        ),
      })
    }
    case 'hold': {
      const payments = state.payments.map((p) =>
        p.invoice.id === action.paymentId
          ? { ...p, decision: 'hold' as const, shiftToWeek: null }
          : p,
      )
      const inv = state.payments.find((p) => p.invoice.id === action.paymentId)?.invoice
      return rebuild({
        ...state,
        payments,
        auditLog: withAudit(
          state,
          inv ? `Отложен платёж ${inv.invoiceNumber}` : 'Платёж отложен',
        ),
      })
    }
    case 'shift': {
      const payments = state.payments.map((p) =>
        p.invoice.id === action.paymentId
          ? { ...p, decision: 'shifted' as const, shiftToWeek: action.week }
          : p,
      )
      const inv = state.payments.find((p) => p.invoice.id === action.paymentId)?.invoice
      return rebuild({
        ...state,
        payments,
        auditLog: withAudit(
          state,
          inv
            ? `${inv.invoiceNumber} перенесён на неделю Н${action.week}`
            : `Платёж перенесён на Н${action.week}`,
        ),
      })
    }
    case 'select_payment':
      return { ...state, selectedPaymentId: action.paymentId }
    case 'set_plant_filter':
      return { ...state, plantFilter: action.plantId }
    case 'recompute':
      return rebuild(state)
    default: {
      const _exhaustive: never = action
      return _exhaustive
    }
  }
}

export function makeQuickRule(kind: 'steel_defer' | 'lower_buffer'): TreasuryRule {
  if (kind === 'steel_defer') {
    return {
      id: 'rule-steel-defer',
      label: 'Отсрочка поставщику «СтальТрейд» 30 дней',
      active: true,
      kind: 'vendor_deferral',
      params: { vendor: 'СтальТрейд', days: 30 },
    }
  }
  return {
    id: 'rule-buffer-12',
    label: 'Неснижаемый остаток группы: 12 млн ₽',
    active: true,
    kind: 'min_cash_buffer',
    params: { amountRub: 12_000_000 },
  }
}