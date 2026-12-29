import { accountSchema, type Account, type AccountFact, type Channel, type Industry, type Opportunity } from './schema'
import { between, intBetween, mulberry32, pick } from './rng'

export const ACCOUNT_COUNT = 400
export const SEED = 20261229

const REGIONS = [
  'Москва',
  'Санкт-Петербург',
  'Екатеринбург',
  'Казань',
  'Новосибирск',
  'Самара',
  'Ростов-на-Дону',
  'Пермь',
  'Уфа',
  'Красноярск',
] as const

const PREFIX = ['Север', 'Волга', 'Урал', 'Тайга', 'Кама', 'Дон', 'Балт', 'Сиб', 'Помор', 'Алтай', 'Ока', 'Печора'] as const
const CORE = ['Строй', 'Энерго', 'Металл', 'Логистик', 'Монтаж', 'Карьер', 'Пром', 'Транс', 'Цемент', 'Снаб', 'Кран', 'Мост'] as const
const TAIL = ['Холдинг', 'Инвест', 'Сервис', 'Групп', 'Альянс', 'Контур', 'Ресурс', 'Поставка'] as const
const FORMS = ['ООО', 'АО'] as const

const FIRST = ['Андрей', 'Мария', 'Игорь', 'Елена', 'Павел', 'Ольга', 'Сергей', 'Наталья', 'Дмитрий', 'Ирина'] as const
const LAST = ['Котов', 'Лебедева', 'Савельев', 'Морозова', 'Ершов', 'Белова', 'Громов', 'Тихонова', 'Фролов', 'Данилова'] as const
const ROLES = ['директор по закупкам', 'главный инженер', 'руководитель снабжения', 'начальник ПТО'] as const

const NEEDS: Record<Industry, readonly string[]> = {
  construction: [
    'нужны поставки арматуры и опалубки под график монолита',
    'ищут замену импортным крепёжным системам на объектах жилья',
    'просят инженерный расчёт нагрузки на временные конструкции',
  ],
  energy: [
    'готовят ремонт подстанции и ищут кабельную продукцию с сертификатами',
    'нужен ЗИП для насосного парка до начала отопительного сезона',
    'согласуют рамочный договор на аварийные поставки',
  ],
  manufacturing: [
    'модернизируют линию и запрашивают приводы с сервисом 24/7',
    'снижают складской запас и хотят поставку точно в срок',
    'нужны материалы с протоколами входного контроля',
  ],
  logistics: [
    'расширяют складской комплекс и ищут стеллажные системы',
    'нужна сервисная поддержка погрузочной техники в трёх хабах',
    'пересматривают поставщика расходников для автопарка',
  ],
}

function channelFor(rng: () => number, potential: number): Channel {
  if (potential > 18_000_000) return rng() > 0.25 ? 'field' : 'inside'
  if (potential > 6_000_000) return rng() > 0.45 ? 'inside' : 'field'
  return rng() > 0.2 ? 'digital' : 'inside'
}

function uniqueName(rng: () => number, used: Set<string>, index: number): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const name = `${pick(rng, FORMS)} «${pick(rng, PREFIX)}${pick(rng, CORE)} ${pick(rng, TAIL)}»`
    if (!used.has(name)) {
      used.add(name)
      return name
    }
  }
  const fallback = `ООО «Контур ${index + 1}»`
  used.add(fallback)
  return fallback
}

function factsFor(accountId: string, industry: Industry, rng: () => number, contactName: string, contactRole: string): AccountFact[] {
  const need = pick(rng, NEEDS[industry])
  return [
    {
      id: `${accountId}-need`,
      accountId,
      kind: 'need',
      text: need,
    },
    {
      id: `${accountId}-contact`,
      accountId,
      kind: 'contact',
      text: `${contactName}, ${contactRole}, принимает решение по рамочному договору`,
    },
    {
      id: `${accountId}-history`,
      accountId,
      kind: 'history',
      text:
        rng() > 0.5
          ? 'в прошлом году брали пилотную партию и просили отсрочку 30 дней'
          : 'закупки идут через тендер раз в квартал, победитель держит цену два сезона',
    },
    {
      id: `${accountId}-constraint`,
      accountId,
      kind: 'constraint',
      text:
        rng() > 0.55
          ? 'склад принимает машины только в будни до 16:00'
          : 'нужна отсрочка платежа и поэтапная отгрузка',
    },
    {
      id: `${accountId}-risk`,
      accountId,
      kind: 'risk',
      text:
        rng() > 0.6
          ? 'параллельно считают предложение текущего поставщика'
          : 'бюджет утверждают после защиты у финансового директора',
    },
  ]
}

export function seedAccounts(seed = SEED, count = ACCOUNT_COUNT): Account[] {
  const rng = mulberry32(seed)
  const used = new Set<string>()
  const accounts: Account[] = []

  for (let i = 0; i < count; i += 1) {
    const industry = pick(rng, ['construction', 'energy', 'manufacturing', 'logistics'] as const)
    const band = rng()
    const annualPotentialRub = Math.round(
      band > 0.88
        ? between(rng, 22_000_000, 64_000_000)
        : band > 0.55
          ? between(rng, 7_000_000, 21_000_000)
          : between(rng, 600_000, 6_500_000),
    )
    const currentRevenueRub = Math.round(annualPotentialRub * between(rng, 0.05, 0.72))
    const contactName = `${pick(rng, FIRST)} ${pick(rng, LAST)}`
    const contactRole = pick(rng, ROLES)
    const id = `ACC-${String(i + 1).padStart(3, '0')}`
    const account = accountSchema.parse({
      id,
      name: uniqueName(rng, used, i),
      industry,
      region: pick(rng, REGIONS),
      annualPotentialRub,
      currentRevenueRub,
      marginPct: between(rng, 0.11, 0.38),
      conversionLikelihood: between(rng, 0.12, 0.78),
      costToServeRub: Math.round(between(rng, 40_000, 920_000)),
      sellerHoursMonth: Number(between(rng, 0.3, 14).toFixed(1)),
      currentChannel: channelFor(rng, annualPotentialRub),
      employees: intBetween(rng, 40, 4200),
      lastOrderDaysAgo: intBetween(rng, 4, 280),
      contactName,
      contactRole,
      facts: factsFor(id, industry, rng, contactName, contactRole),
    })
    accounts.push(account)
  }

  return accounts
}

export function seedOpportunities(accounts: Account[]): Opportunity[] {
  return accounts
    .filter((account) => account.annualPotentialRub >= 14_000_000)
    .slice(0, 12)
    .map((account, index) => ({
      id: `OPP-${String(index + 1).padStart(2, '0')}`,
      accountId: account.id,
      title: `Рамочная поставка для ${account.name}`,
      amountRub: Math.round(account.annualPotentialRub * 0.42),
      stage: index % 3 === 0 ? 'qualify' : index % 3 === 1 ? 'propose' : 'negotiate',
      competitor: index % 2 === 0 ? 'РегионСнаб Комплект' : 'ПромТрейд Альянс',
      requestedDiscountPct: index % 4 === 0 ? 0.14 : 0.06,
    }))
}
