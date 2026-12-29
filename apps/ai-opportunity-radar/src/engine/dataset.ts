import { addDays, formatISO } from 'date-fns'
import {
  NAME_STEMS,
  NAME_TAILS,
  PERSON_FIRST,
  PERSON_LAST,
  PRODUCTS,
  ROLES,
  SELLERS,
} from './catalog'
import { mulberry32, pick, pickN, randInt } from './prng'
import {
  DatasetSchema,
  type Company,
  type Dataset,
  type Industry,
  type ProductId,
  type Region,
  type Signal,
  type SignalKind,
} from './schemas'

export const DATASET_SEED = 20260716
export const DATASET_AS_OF = '2026-07-16'

const INDUSTRIES: Industry[] = ['construction', 'energy', 'manufacturing', 'logistics']
const REGIONS: Region[] = ['cfo', 'szfo', 'yufo', 'pfo', 'urfo', 'sfo', 'dfo', 'skfo']
const KINDS: SignalKind[] = ['news', 'tender', 'hiring', 'capex', 'site', 'regulatory']
const SOURCES = [
  'Отраслевой вестник «Контур»',
  'Площадка закупок «Снабконтур»',
  'Кадровый монитор «Цех»',
  'Реестр инвестпроектов',
  'Сводка промышленных площадок',
  'Бюллетень техрегулирования',
]

function companyName(rng: () => number, index: number): string {
  const stem = NAME_STEMS[index % NAME_STEMS.length] ?? 'Северный Контур'
  const tail = pick(rng, NAME_TAILS)
  const suffix = index >= NAME_STEMS.length ? ` ${Math.floor(index / NAME_STEMS.length) + 1}` : ''
  return `${stem} ${tail}${suffix}`
}

function person(rng: () => number): string {
  return `${pick(rng, PERSON_FIRST)} ${pick(rng, PERSON_LAST)}`
}

function signalText(
  kind: SignalKind,
  company: Company,
  productName: string,
  amount: number | null,
): { title: string; body: string } {
  switch (kind) {
    case 'tender':
      return {
        title: `${company.name}: тендер на ${productName.toLowerCase()}`,
        body: `${company.name} объявила конкурс на поставку «${productName}» для площадки в регионе. Срок подачи заявок ограничен, бюджет около ${amount ?? 12} млн руб.`,
      }
    case 'hiring':
      return {
        title: `${company.name} набирает инженеров под расширение`,
        body: `В открытых вакансиях ${company.name} вырос спрос на инженеров КИПиА и механиков. Найм связан с увеличением мощности и подготовкой нового участка.`,
      }
    case 'capex':
      return {
        title: `${company.name} утвердила капвложения ${amount ?? 40} млн руб.`,
        body: `Совет директоров ${company.name} одобрил программу капитальных вложений. В смете отдельно выделены ${productName.toLowerCase()} и пусконаладка.`,
      }
    case 'site':
      return {
        title: `${company.name} запускает новую площадку`,
        body: `${company.name} объявила о старте строительства новой площадки. На первом этапе нужны кабельные системы, автоматика и инжиниринг ПНР.`,
      }
    case 'regulatory':
      return {
        title: `${company.name}: новые требования к промышленной безопасности`,
        body: `Для объектов ${company.name} вступили требования по модернизации арматуры и систем контроля. Компании нужен план соответствия в ближайший квартал.`,
      }
    case 'news':
      return {
        title: `${company.name} расширяет мощность производства`,
        body: `${company.name} сообщила о расширении выпуска. Рост мощности потребует насосного оборудования, сервиса ТОиР и усиления закупочной команды.`,
      }
    default: {
      const exhaustive: never = kind
      throw new Error(`unknown signal kind: ${exhaustive}`)
    }
  }
}

export function generateDataset(seed = DATASET_SEED): Dataset {
  const rng = mulberry32(seed)
  const companies: Company[] = []

  for (let i = 0; i < 120; i += 1) {
    const industry = INDUSTRIES[i % INDUSTRIES.length] ?? 'construction'
    const region = REGIONS[i % REGIONS.length] ?? 'cfo'
    const sizeRoll = rng()
    const size = sizeRoll > 0.82 ? 'enterprise' : sizeRoll > 0.45 ? 'large' : 'mid'
    const employees =
      size === 'enterprise' ? randInt(rng, 1800, 6400) : size === 'large' ? randInt(rng, 420, 1700) : randInt(rng, 90, 400)
    const revenueMln =
      size === 'enterprise' ? randInt(rng, 18000, 72000) : size === 'large' ? randInt(rng, 3500, 17000) : randInt(rng, 600, 3400)
    const industryProducts = PRODUCTS.filter((product) => product.industries.includes(industry)).map(
      (product) => product.id,
    )
    const currentCount = rng() > 0.55 ? randInt(rng, 1, 2) : 0
    const currentProducts = pickN(rng, industryProducts, currentCount)
    const remaining = industryProducts.filter((id) => !currentProducts.includes(id))
    const likelyNeeds = pickN(rng, remaining.length > 0 ? remaining : industryProducts, randInt(rng, 1, 3))
    const makers = pickN(rng, ROLES, randInt(rng, 2, 3)).map((role) => ({
      name: person(rng),
      role: role.role,
      influence: role.influence,
    }))
    const relationship = rng() > 0.78 ? 'active' : rng() > 0.5 ? 'known' : 'new'
    companies.push({
      id: `c-${String(i + 1).padStart(3, '0')}`,
      name: companyName(rng, i),
      industry,
      size,
      region,
      employees,
      revenueMln,
      currentProducts,
      likelyNeeds,
      decisionMakers: makers,
      relationship,
    })
  }

  const signals: Signal[] = []
  const asOf = new Date(`${DATASET_AS_OF}T00:00:00Z`)
  for (let i = 0; i < 300; i += 1) {
    const company = companies[i % companies.length] ?? companies[0]
    if (!company) throw new Error('dataset has no companies')
    const kind = KINDS[i % KINDS.length] ?? 'news'
    const productId = (company.likelyNeeds[0] ?? company.currentProducts[0] ?? 'pumps') as ProductId
    const product = PRODUCTS.find((item) => item.id === productId) ?? PRODUCTS[0]
    if (!product) throw new Error('catalog has no products')
    const amount = kind === 'tender' || kind === 'capex' ? randInt(rng, 8, 90) : null
    const text = signalText(kind, company, product.name, amount)
    const publishedAt = formatISO(addDays(asOf, -randInt(rng, 1, 86)), { representation: 'complete' })
    signals.push({
      id: `sig-${String(i + 1).padStart(3, '0')}`,
      companyId: company.id,
      kind,
      title: text.title,
      body: text.body,
      publishedAt,
      source: SOURCES[KINDS.indexOf(kind)] ?? SOURCES[0] ?? 'Отраслевой вестник «Контур»',
      amountMln: amount,
    })
  }

  return DatasetSchema.parse({
    seed,
    asOf: DATASET_AS_OF,
    products: PRODUCTS,
    companies,
    signals,
    sellers: SELLERS,
  })
}
