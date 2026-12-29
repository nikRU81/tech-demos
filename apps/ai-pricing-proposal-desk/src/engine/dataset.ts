import seedrandom from 'seedrandom'
import { ACCOUNT_POOL, FAMILIES, OFFERINGS, REGIONS, SEGMENTS } from './catalog'
import { kopecks, type Kopecks } from './money'
import { pick } from './rng'
import { dealSchema, openDealSchema, type Deal, type OpenDeal } from './schemas'

const HISTORY_COUNT = 3000
const SEED = 0x5e0d

function sigmoid(z: number): number {
  if (z > 20) return 1
  if (z < -20) return 0
  return 1 / (1 + Math.exp(-z))
}

function dateFromIndex(index: number): string {
  const start = Date.UTC(2024, 0, 8)
  const day = start + index * 86_400_000
  return new Date(day).toISOString().slice(0, 10)
}

export function buildHistory(count = HISTORY_COUNT, seed = SEED): Deal[] {
  const rng = seedrandom(String(seed))
  const deals: Deal[] = []
  for (let i = 0; i < count; i += 1) {
    const listRub = 1_800_000 + Math.floor(rng() * 46_000_000)
    const discountBps = 200 + Math.floor(rng() * 2_600)
    const offBps = 150 + Math.floor(rng() * 700)
    const costBps = 6_200 + Math.floor(rng() * 1_600)
    const discount = discountBps / 10_000
    const won = rng() < sigmoid(-3.4 + 18 * discount)
    const deal = dealSchema.parse({
      id: `H-${String(i + 1).padStart(4, '0')}`,
      closedOn: dateFromIndex(i % 700),
      account: pick(rng, ACCOUNT_POOL),
      segment: pick(rng, SEGMENTS),
      region: pick(rng, REGIONS),
      family: pick(rng, FAMILIES),
      offering: pick(rng, OFFERINGS),
      listKopecks: listRub * 100,
      invoiceDiscountBps: discountBps,
      offInvoiceBps: offBps,
      costRatioBps: costBps,
      won,
    })
    deals.push(deal)
  }
  return deals
}

const OPEN_BLUEPRINTS: Array<Omit<OpenDeal, 'listKopecks'>> = [
  {
    id: 'D-1041',
    openedOn: '2026-12-02',
    account: 'ООО «Северный контур тепла»',
    segment: 'энергетика',
    region: 'Северо-Запад',
    family: 'насосное оборудование',
    offering: 'Насосная группа с резервом',
    invoiceDiscountBps: 1_450,
    offInvoiceBps: 320,
    costRatioBps: 7_100,
    owner: 'Елена Соколова',
  },
  {
    id: 'D-1042',
    openedOn: '2026-12-04',
    account: 'АО «Южный логистический хаб»',
    segment: 'логистика',
    region: 'Юг',
    family: 'металлоконструкции',
    offering: 'Металлоконструкции эстакады',
    invoiceDiscountBps: 2_100,
    offInvoiceBps: 480,
    costRatioBps: 7_400,
    owner: 'Игорь Белов',
  },
  {
    id: 'D-1043',
    openedOn: '2026-12-06',
    account: 'ООО «Уральский машиностроительный контур»',
    segment: 'машиностроение',
    region: 'Урал',
    family: 'инжиниринговые услуги',
    offering: 'Пусконаладка теплового контура',
    invoiceDiscountBps: 600,
    offInvoiceBps: 200,
    costRatioBps: 6_400,
    owner: 'Марина Лебедева',
  },
  {
    id: 'D-1044',
    openedOn: '2026-12-08',
    account: 'АО «Приволжский стройконтур»',
    segment: 'строительство',
    region: 'Центр',
    family: 'комплектация материалов',
    offering: 'Комплект трубопроводов котельной',
    invoiceDiscountBps: 980,
    offInvoiceBps: 260,
    costRatioBps: 6_900,
    owner: 'Павел Орлов',
  },
  {
    id: 'D-1045',
    openedOn: '2026-12-09',
    account: 'ООО «Сибирская энергосеть»',
    segment: 'энергетика',
    region: 'Сибирь',
    family: 'трубопроводная арматура',
    offering: 'Задвижка клиновая DN200',
    invoiceDiscountBps: 1_750,
    offInvoiceBps: 410,
    costRatioBps: 7_200,
    owner: 'Елена Соколова',
  },
  {
    id: 'D-1046',
    openedOn: '2026-12-11',
    account: 'АО «Обская генерация»',
    segment: 'энергетика',
    region: 'Сибирь',
    family: 'насосное оборудование',
    offering: 'Насос центробежный КМ 80-50',
    invoiceDiscountBps: 420,
    offInvoiceBps: 180,
    costRatioBps: 6_600,
    owner: 'Игорь Белов',
  },
  {
    id: 'D-1047',
    openedOn: '2026-12-12',
    account: 'ООО «Балтийский портовый терминал»',
    segment: 'логистика',
    region: 'Северо-Запад',
    family: 'металлоконструкции',
    offering: 'Ферма покрытия ЛМК-18',
    invoiceDiscountBps: 1_180,
    offInvoiceBps: 300,
    costRatioBps: 7_050,
    owner: 'Марина Лебедева',
  },
  {
    id: 'D-1048',
    openedOn: '2026-12-14',
    account: 'АО «Камский металлопрокат»',
    segment: 'машиностроение',
    region: 'Урал',
    family: 'трубопроводная арматура',
    offering: 'Клапан регулирующий DN150',
    invoiceDiscountBps: 2_350,
    offInvoiceBps: 520,
    costRatioBps: 7_600,
    owner: 'Павел Орлов',
  },
]

const OPEN_LIST_RUB = [
  18_400_000, 27_600_000, 9_800_000, 14_200_000, 22_150_000, 11_400_000, 31_800_000, 16_900_000,
]

export function buildOpenDeals(): OpenDeal[] {
  return OPEN_BLUEPRINTS.map((deal, index) =>
    openDealSchema.parse({
      ...deal,
      listKopecks: OPEN_LIST_RUB[index]! * 100,
    }),
  )
}

export interface PricedDeal {
  listKopecks: number
  invoiceDiscountBps: number
  offInvoiceBps: number
  costRatioBps: number
}

export function costOf(deal: PricedDeal): Kopecks {
  return kopecks(Math.round((deal.listKopecks * deal.costRatioBps) / 10_000))
}
