import { CatalogSchema, type Catalog, type Industry, type IntelKind, type Product } from "./schemas"
import { AS_OF_MONTH, monthList } from "./months"
import { mulberry32, pick, randInt, type Rng } from "./prng"

export const DATASET_SEED = 20261229
export const SHOWCASE_ACCOUNT_ID = "acc-sever-most"
export const ENERGY_ACCOUNT_ID = "acc-kaspiy-energy"

const PRODUCTS: Product[] = [
  { id: "p-pump", name: "Насос ЦНС-180", category: "насосы", listPriceRub: 1_850_000, unitCostRub: 1_240_000 },
  { id: "p-seal", name: "Комплект уплотнений насоса", category: "ЗИП", listPriceRub: 86_000, unitCostRub: 41_000 },
  { id: "p-valve", name: "Задвижка клиновая DN200", category: "арматура", listPriceRub: 214_000, unitCostRub: 138_000 },
  { id: "p-check", name: "Клапан обратный DN150", category: "арматура", listPriceRub: 96_000, unitCostRub: 58_000 },
  { id: "p-cable", name: "Кабель силовой 10 кВ", category: "электрика", listPriceRub: 4_200, unitCostRub: 2_750 },
  { id: "p-vfd", name: "Частотный преобразователь 55 кВт", category: "электрика", listPriceRub: 640_000, unitCostRub: 455_000 },
  { id: "p-bearing", name: "Подшипник 3620", category: "ЗИП", listPriceRub: 18_400, unitCostRub: 9_800 },
  { id: "p-pipe", name: "Труба бесшовная 159", category: "материалы", listPriceRub: 72_000, unitCostRub: 51_000 },
  { id: "p-weld", name: "Сварочный аппарат инверторный", category: "оборудование", listPriceRub: 128_000, unitCostRub: 79_000 },
  { id: "p-cabinet", name: "Шкаф управления насосной", category: "автоматика", listPriceRub: 910_000, unitCostRub: 620_000 },
  { id: "p-ppe", name: "Комплект СИЗ бригады", category: "охрана труда", listPriceRub: 24_500, unitCostRub: 13_200 },
  { id: "p-comp", name: "Компрессор винтовой 75 кВт", category: "оборудование", listPriceRub: 2_150_000, unitCostRub: 1_540_000 },
  { id: "p-hex", name: "Теплообменник пластинчатый", category: "теплотехника", listPriceRub: 780_000, unitCostRub: 510_000 },
  { id: "p-sensor", name: "Датчик давления", category: "КИПиА", listPriceRub: 32_000, unitCostRub: 17_400 },
  { id: "p-eng", name: "Инжиниринг шеф-монтажа", category: "услуги", listPriceRub: 420_000, unitCostRub: 210_000 },
  { id: "p-service", name: "Сервис ТО насосного парка", category: "услуги", listPriceRub: 265_000, unitCostRub: 118_000 },
  { id: "p-filter", name: "Фильтр сетчатый DN200", category: "арматура", listPriceRub: 54_000, unitCostRub: 29_000 },
  { id: "p-coupling", name: "Муфта соединительная", category: "ЗИП", listPriceRub: 41_000, unitCostRub: 22_500 },
]

const INDUSTRY_BASKET: Record<Industry, string[]> = {
  construction: ["p-pipe", "p-weld", "p-ppe", "p-valve", "p-cable", "p-pump", "p-seal"],
  energy: ["p-pump", "p-seal", "p-vfd", "p-cabinet", "p-cable", "p-sensor", "p-service", "p-hex"],
  manufacturing: ["p-comp", "p-bearing", "p-coupling", "p-vfd", "p-sensor", "p-filter", "p-eng"],
  logistics: ["p-ppe", "p-weld", "p-comp", "p-cable", "p-bearing", "p-filter"],
}

const ACCOUNT_STEMS = [
  "Северный Мост", "Каспий", "Урал", "Балт", "Волга", "Сибирь", "Дон", "Кама", "Енисей", "Амур",
  "Ладога", "Онега", "Печора", "Иртыш", "Ангара", "Тобол", "Вятка", "Ока", "Сура", "Мезень",
]
const ACCOUNT_TAILS: Record<Industry, string[]> = {
  construction: ["Строй", "Мост", "Инжстрой", "Промстрой"],
  energy: ["Энерго", "Сеть", "Генерация", "Тепло"],
  manufacturing: ["Маш", "Комплект", "Завод", "Пром"],
  logistics: ["Логистик", "Терминал", "Транс", "Склад"],
}
const REGIONS = ["Москва", "Санкт-Петербург", "Казань", "Екатеринбург", "Новосибирск", "Самара", "Пермь", "Ростов-на-Дону", "Уфа", "Красноярск"]
const OWNERS = ["Ирина Ковалёва", "Павел Демидов", "Анна Савельева", "Олег Нестеров", "Мария Лапшина", "Денис Ершов"]
const INTEL_SOURCES = ["отраслевой бюллетень", "реестр контрактов", "лента назначений", "календарь отраслевых площадок"]

function industryTitle(industry: Industry): string {
  switch (industry) {
    case "construction":
      return "строительство"
    case "energy":
      return "энергетика"
    case "manufacturing":
      return "производство"
    case "logistics":
      return "логистика"
    default: {
      const exhaustive: never = industry
      return exhaustive
    }
  }
}

function innFor(index: number): string {
  return String(7701000000 + index * 17).slice(0, 10)
}

function accountName(rng: Rng, industry: Industry, used: Set<string>): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const name = `${pick(rng, ACCOUNT_STEMS)}${pick(rng, ACCOUNT_TAILS[industry])}`
    if (!used.has(name)) {
      used.add(name)
      return name
    }
  }
  const fallback = `Контур ${used.size + 1}`
  used.add(fallback)
  return fallback
}

function intelFor(rng: Rng, accountId: string, name: string, industry: Industry, index: number): Catalog["intel"] {
  const kinds: IntelKind[] = ["news", "leadership", "investment", "event"]
  const events: Catalog["intel"] = []
  const count = 2 + (index % 3)
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[(index + i) % kinds.length] ?? "news"
    const month = `2026-${String(6 + ((index + i) % 7)).padStart(2, "0")}`
    const day = String(randInt(rng, 3, 26)).padStart(2, "0")
    const templates: Record<IntelKind, { title: string; body: string }> = {
      news: {
        title: `${name} расширяет площадку в регионе`,
        body: `По отраслевому бюллетеню ${name} готовит расширение производственной площадки. Для поставщика это окно на арматуру, кабель и сервис.`,
      },
      leadership: {
        title: `Смена технического директора в ${name}`,
        body: `В ${name} назначен новый технический директор. Первые 90 дней обычно пересматривают спецификации ЗИП и сервисные контракты.`,
      },
      investment: {
        title: `${name} утвердил инвестиционный план`,
        body: `Совет ${name} утвердил план модернизации на 2027 год. В фокусе насосный парк, частотное регулирование и шкафы управления.`,
      },
      event: {
        title: `${name} участвует в отраслевой сессии`,
        body: `Команда закупок ${name} заявлена на отраслевую сессию. Имеет смысл подготовить питч по кросс-селлу и сервису.`,
      },
    }
    const text = templates[kind]
    events.push({
      id: `intel-${accountId}-${i}`,
      accountId,
      date: `${month}-${day}`,
      kind,
      title: text.title,
      body: `${text.body} Отрасль: ${industryTitle(industry)}.`,
      source: pick(rng, INTEL_SOURCES),
    })
  }
  return events
}

export function generateCatalog(seed = DATASET_SEED): Catalog {
  const rng = mulberry32(seed)
  const months = monthList(AS_OF_MONTH, 24)
  const used = new Set<string>(["Северный Мост Строй", "КаспийЭнерго"])
  const accounts: Catalog["accounts"] = [
    {
      id: SHOWCASE_ACCOUNT_ID,
      name: "Северный Мост Строй",
      industry: "construction",
      region: "Санкт-Петербург",
      owner: "Ирина Ковалёва",
      inn: innFor(1),
      employees: 1840,
    },
    {
      id: ENERGY_ACCOUNT_ID,
      name: "КаспийЭнерго",
      industry: "energy",
      region: "Астрахань",
      owner: "Павел Демидов",
      inn: innFor(2),
      employees: 2620,
    },
  ]
  const industries: Industry[] = ["construction", "energy", "manufacturing", "logistics"]
  for (let i = 0; i < 58; i += 1) {
    const industry = industries[i % industries.length] ?? "construction"
    accounts.push({
      id: `acc-${String(i + 3).padStart(2, "0")}`,
      name: accountName(rng, industry, used),
      industry,
      region: pick(rng, REGIONS),
      owner: pick(rng, OWNERS),
      inn: innFor(i + 3),
      employees: randInt(rng, 180, 4200),
    })
  }

  const orders: Catalog["orders"] = []
  let orderSeq = 1
  for (const account of accounts) {
    const basket = INDUSTRY_BASKET[account.industry]
    for (const month of months) {
      const monthIndex = months.indexOf(month)
      for (const productId of basket) {
        const product = PRODUCTS.find((item) => item.id === productId)
        if (!product) continue
        let qty = randInt(rng, 1, product.category === "электрика" && product.id === "p-cable" ? 80 : 6)
        if (account.id !== SHOWCASE_ACCOUNT_ID && account.id !== ENERGY_ACCOUNT_ID && rng() < 0.08) {
          qty = 0
        }
        if (account.id === SHOWCASE_ACCOUNT_ID && productId === "p-seal") {
          qty = 0
        }
        if (account.industry === "construction" && productId === "p-seal" && account.id !== SHOWCASE_ACCOUNT_ID && rng() < 0.35) {
          qty = 0
        }
        if (account.id === SHOWCASE_ACCOUNT_ID && monthIndex >= 21) {
          qty = Math.max(0, Math.round(qty * 0.42))
        }
        if (account.id === ENERGY_ACCOUNT_ID && productId === "p-cabinet") {
          qty = 0
        }
        if (qty === 0) continue
        const priceFactor = account.id === SHOWCASE_ACCOUNT_ID ? 0.93 : 0.97 + rng() * 0.08
        const revenueRub = Math.round(product.listPriceRub * priceFactor * qty)
        const marginRub = Math.round(revenueRub - product.unitCostRub * qty)
        orders.push({
          id: `ord-${orderSeq}`,
          accountId: account.id,
          productId,
          month,
          qty,
          revenueRub,
          marginRub,
        })
        orderSeq += 1
      }
    }
  }

  const intel = accounts.flatMap((account, index) => intelFor(rng, account.id, account.name, account.industry, index))
  intel.push({
    id: "intel-showcase-invest",
    accountId: SHOWCASE_ACCOUNT_ID,
    date: "2026-11-18",
    kind: "investment",
    title: "Северный Мост Строй утвердил модернизацию насосных узлов",
    body: "Заказчик утвердил замену насосных узлов на двух мостовых площадках в 2027 году. В спецификации пока нет комплектов уплотнений и сервиса ТО.",
    source: "реестр контрактов",
  })
  intel.push({
    id: "intel-energy-lead",
    accountId: ENERGY_ACCOUNT_ID,
    date: "2026-10-07",
    kind: "leadership",
    title: "КаспийЭнерго назначил директора по закупкам",
    body: "Новый директор по закупкам КаспийЭнерго объявил пересмотр рамочных договоров на шкафы управления и частотные преобразователи.",
    source: "лента назначений",
  })

  const meetings: Catalog["meetings"] = [
    {
      id: "mtg-sever-1",
      accountId: SHOWCASE_ACCOUNT_ID,
      date: "2026-12-18",
      title: "Квартальный разбор поставок и питч сервиса",
      attendees: ["Ирина Ковалёва", "руководитель закупок", "главный механик"],
      status: "planned",
    },
    {
      id: "mtg-kaspiy-1",
      accountId: ENERGY_ACCOUNT_ID,
      date: "2026-12-22",
      title: "Пересмотр рамочного договора на автоматику",
      attendees: ["Павел Демидов", "директор по закупкам"],
      status: "planned",
    },
  ]
  for (const account of accounts.slice(2, 14)) {
    meetings.push({
      id: `mtg-${account.id}`,
      accountId: account.id,
      date: `2026-12-${String(10 + (meetings.length % 18)).padStart(2, "0")}`,
      title: `Рабочая встреча по плану поставок`,
      attendees: [account.owner, "специалист закупок"],
      status: "planned",
    })
  }

  return CatalogSchema.parse({
    asOfMonth: AS_OF_MONTH,
    products: PRODUCTS,
    accounts,
    orders,
    intel,
    meetings,
  })
}
