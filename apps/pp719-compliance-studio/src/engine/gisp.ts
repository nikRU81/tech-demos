import type { GispItem } from "@/data/types"

export type GispSource = {
  registryRecordFields: {
    field: string
    legalRef: string
    mandatory: boolean | string
    checkerWeight: number
    remediation: string
  }[]
  extractFormFields: string[]
  extractFormLegalRef: string
  catalogProductFields: {
    fields: {
      field: string
      checkerWeight: number
      remediation: string
    }[]
    producerFieldsFromPp1604: string[]
  }
  digitalPassport: {
    legalRef: string
    facts: string[]
  }
  buyerChecklistFromPost: string[]
  meta: {
    weightDisclaimer: string
    reachability: { conclusion: string }
  }
}

export function buildGispItems(source: GispSource): GispItem[] {
  const items: GispItem[] = []
  for (const [index, field] of source.registryRecordFields.entries()) {
    items.push({
      id: `registry-${index}`,
      section: "Реестровая запись РРПП",
      field: field.field,
      legalRef: field.legalRef,
      weight: field.checkerWeight,
      mandatory: String(field.mandatory),
      remediation: field.remediation,
    })
  }
  for (const [index, field] of source.extractFormFields.entries()) {
    items.push({
      id: `extract-${index}`,
      section: "Форма выписки",
      field,
      legalRef: source.extractFormLegalRef,
      weight: 4,
      mandatory: "true",
      remediation: "Сверить поле с актуальной выпиской из реестра",
    })
  }
  for (const [index, field] of source.catalogProductFields.fields.entries()) {
    items.push({
      id: `catalog-${index}`,
      section: "Карточка каталога ГИСП",
      field: field.field,
      legalRef: "ПП РФ № 1604 в редакции ПП РФ № 896",
      weight: field.checkerWeight,
      mandatory: "true",
      remediation: field.remediation,
    })
  }
  for (const [index, field] of source.catalogProductFields.producerFieldsFromPp1604.entries()) {
    items.push({
      id: `producer-${index}`,
      section: "Сведения о производителе, ПП 1604",
      field,
      legalRef: "ПП РФ № 1604",
      weight: 3,
      mandatory: "true",
      remediation: "Заполнить сведения о производителе как в карточке каталога",
    })
  }
  items.push({
    id: "passport-formed",
    section: "Цифровой паспорт",
    field: "Цифровой паспорт сформирован оператором ГИСП и имеет уникальный номер",
    legalRef: source.digitalPassport.legalRef,
    weight: 6,
    mandatory: "true",
    remediation: "Проверить номер цифрового паспорта в каталоге",
  })
  for (const [index, field] of source.buyerChecklistFromPost.entries()) {
    items.push({
      id: `buyer-${index}`,
      section: "Шорт-лист закупщика Ростеха",
      field,
      legalRef: "пост t.me/reestr719/628 и статья reestr-719.ru",
      weight: 8,
      mandatory: "true",
      remediation: "Закрыть критерий шорт-листа до подачи предложения",
    })
  }
  return items
}

export function scoreGisp(items: GispItem[], checked: Record<string, boolean>): {
  earned: number
  max: number
  percent: number
  missing: GispItem[]
} {
  let earned = 0
  let max = 0
  const missing: GispItem[] = []
  for (const item of items) {
    max += item.weight
    if (checked[item.id]) earned += item.weight
    else missing.push(item)
  }
  return {
    earned,
    max,
    percent: max === 0 ? 0 : Math.round((earned / max) * 100),
    missing,
  }
}
