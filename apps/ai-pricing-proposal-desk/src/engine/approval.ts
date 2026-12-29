export type ApproverRole =
  | 'менеджер сделки'
  | 'руководитель направления'
  | 'коммерческий директор'
  | 'генеральный директор'

export interface ApprovalRule {
  maxDiscountBps: number
  role: ApproverRole
  note: string
}

export const APPROVAL_MATRIX: readonly ApprovalRule[] = [
  {
    maxDiscountBps: 500,
    role: 'менеджер сделки',
    note: 'Скидка до 5% от прайса закрывается менеджером.',
  },
  {
    maxDiscountBps: 1_000,
    role: 'руководитель направления',
    note: 'Скидка свыше 5% и до 10% требует руководителя направления.',
  },
  {
    maxDiscountBps: 1_800,
    role: 'коммерческий директор',
    note: 'Скидка свыше 10% и до 18% требует коммерческого директора.',
  },
  {
    maxDiscountBps: 10_000,
    role: 'генеральный директор',
    note: 'Скидка свыше 18% требует генерального директора.',
  },
]

export function requiredApprover(discountBps: number): ApprovalRule {
  for (const rule of APPROVAL_MATRIX) {
    if (discountBps <= rule.maxDiscountBps) return rule
  }
  return APPROVAL_MATRIX[APPROVAL_MATRIX.length - 1]!
}
