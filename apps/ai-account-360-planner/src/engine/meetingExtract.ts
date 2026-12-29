import { addDays, format, parse } from "date-fns"
import type { Catalog } from "./schemas"

export type Commitment = {
  text: string
  dueDate: string | null
}

export type MeetingExtraction = {
  competitors: string[]
  productNeeds: string[]
  objections: string[]
  commitments: Commitment[]
  nextSteps: string[]
  citations: Array<{ field: string; quote: string }>
}

const COMPETITORS = [
  "ПромАрсенал",
  "ТехноСнаб",
  "Вектор конкурент",
  "СибКомплект",
  "РемМаш",
  "АльянсПоставка",
]

const OBJECTION_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "цена выше ожидаемой", re: /дорог|цен[аые]|скидк|дешевле/i },
  { label: "срок поставки", re: /срок|поставк|опоздан|логистик/i },
  { label: "сомнение в ресурсе оборудования", re: /ресурс|надёжн|надежн|отказ|поломк/i },
  { label: "нужна отсрочка платежа", re: /отсрочк|оплат/i },
]

const MONTHS: Record<string, number> = {
  января: 0,
  февраля: 1,
  марта: 2,
  апреля: 3,
  мая: 4,
  июня: 5,
  июля: 6,
  августа: 7,
  сентября: 8,
  октября: 9,
  ноября: 10,
  декабря: 11,
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

function parseDueDate(sentence: string, asOf: Date): string | null {
  const iso = sentence.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
  if (iso?.[1]) return iso[1]
  const dotted = sentence.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](20\d{2}))?\b/)
  if (dotted) {
    const day = Number(dotted[1])
    const month = Number(dotted[2])
    const year = dotted[3] ? Number(dotted[3]) : asOf.getFullYear()
    return format(new Date(year, month - 1, day), "yyyy-MM-dd")
  }
  const named = sentence.match(/\b(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+(20\d{2}))?/i)
  if (named) {
    const day = Number(named[1])
    const month = MONTHS[named[2]?.toLowerCase() ?? ""]
    const year = named[3] ? Number(named[3]) : asOf.getFullYear()
    if (month !== undefined) {
      return format(new Date(year, month, day), "yyyy-MM-dd")
    }
  }
  if (/через\s+недел/i.test(sentence)) {
    return format(addDays(asOf, 7), "yyyy-MM-dd")
  }
  if (/до\s+конца\s+месяца/i.test(sentence)) {
    return format(new Date(asOf.getFullYear(), asOf.getMonth() + 1, 0), "yyyy-MM-dd")
  }
  return null
}

export function extractMeetingFields(transcript: string, catalog: Catalog, asOf = new Date("2026-12-18")): MeetingExtraction {
  const parts = sentences(transcript)
  const competitors = COMPETITORS.filter((name) => transcript.toLowerCase().includes(name.toLowerCase()))
  const productNeeds = catalog.products
    .filter((product) => transcript.toLowerCase().includes(product.name.toLowerCase()) || transcript.toLowerCase().includes(product.category.toLowerCase()))
    .map((product) => product.name)

  const objections: string[] = []
  const citations: MeetingExtraction["citations"] = []
  for (const part of parts) {
    for (const pattern of OBJECTION_PATTERNS) {
      if (pattern.re.test(part) && !objections.includes(pattern.label)) {
        objections.push(pattern.label)
        citations.push({ field: "objection", quote: part })
      }
    }
  }

  const commitments: Commitment[] = []
  const nextSteps: string[] = []
  for (const part of parts) {
    if (/обязу|согласовал|пришл|направ|подтверд|подготов/i.test(part)) {
      commitments.push({ text: part, dueDate: parseDueDate(part, asOf) })
      citations.push({ field: "commitment", quote: part })
    }
    if (/следующ|далее|договорил|встрет|созвон|кп\b|коммерческ/i.test(part)) {
      nextSteps.push(part)
      citations.push({ field: "next_step", quote: part })
    }
  }

  for (const name of competitors) {
    const quote = parts.find((part) => part.toLowerCase().includes(name.toLowerCase()))
    if (quote) citations.push({ field: "competitor", quote })
  }
  for (const name of productNeeds) {
    const quote = parts.find((part) => part.toLowerCase().includes(name.toLowerCase()))
    if (quote) citations.push({ field: "product_need", quote })
  }

  return { competitors, productNeeds, objections, commitments, nextSteps, citations }
}

export const SAMPLE_MEETING_TRANSCRIPT = [
  "Добрый день. Сегодня разбираем поставки для Северный Мост Строй.",
  "Главный механик сказал, что насосы ЦНС-180 работают, но комплекты уплотнений они пока берут у ПромАрсенал.",
  "Нам нужна цена не выше текущей, иначе снова уйдём к ПромАрсенал. Срок поставки тоже критичен, площадка не ждёт.",
  "Мы готовы рассмотреть сервис ТО насосного парка, если ВекторПром даст пилот на два узла.",
  "Договорились: Ирина направит коммерческое предложение по уплотнениям и сервису до 22 декабря 2026.",
  "Следующий созвон назначим на 25 декабря 2026, туда же подключим главного механика.",
  "Заказчик подтвердил, что инвестиционный план по насосным узлам остаётся в силе.",
].join(" ")

export function parseAsOf(isoDate: string): Date {
  return parse(isoDate, "yyyy-MM-dd", new Date())
}
