import type { Account, Product, Seller } from "./types"

export const COMPANY_NAME = "Нордлайн Инжиниринг"
export const WORKSPACE_SEED = 20261222
export const ASOF = "2026-12-22"
export const HISTORY_START = "2025-12-22"

export const SELLERS: Seller[] = [
  { id: "s01", name: "Анна Ремизова", region: "Северо-Запад", team: "Капитальные проекты", quotaRub: 86_000_000, skill: 0.78 },
  { id: "s02", name: "Павел Дронов", region: "Центр", team: "Капитальные проекты", quotaRub: 92_000_000, skill: 0.71 },
  { id: "s03", name: "Елена Крылова", region: "Поволжье", team: "Сервис", quotaRub: 64_000_000, skill: 0.74 },
  { id: "s04", name: "Сергей Лаптев", region: "Урал", team: "Капитальные проекты", quotaRub: 88_000_000, skill: 0.66 },
  { id: "s05", name: "Ольга Нестерова", region: "Сибирь", team: "Сервис", quotaRub: 58_000_000, skill: 0.69 },
  { id: "s06", name: "Дмитрий Жуков", region: "Центр", team: "Сервис", quotaRub: 61_000_000, skill: 0.62 },
  { id: "s07", name: "Марина Кольцова", region: "Юг", team: "Капитальные проекты", quotaRub: 79_000_000, skill: 0.58 },
  { id: "s08", name: "Илья Сафронов", region: "Поволжье", team: "Капитальные проекты", quotaRub: 84_000_000, skill: 0.73 },
  { id: "s09", name: "Наталья Белова", region: "Северо-Запад", team: "Сервис", quotaRub: 55_000_000, skill: 0.76 },
  { id: "s10", name: "Кирилл Орлов", region: "Урал", team: "Сервис", quotaRub: 57_000_000, skill: 0.64 },
]

export const PRODUCTS: Product[] = [
  { id: "p01", name: "Насос НЛ-80", family: "Оборудование", listPriceRub: 4_800_000 },
  { id: "p02", name: "Задвижка ЗК-150", family: "Арматура", listPriceRub: 1_150_000 },
  { id: "p03", name: "Шкаф КИПиА", family: "Автоматика", listPriceRub: 2_650_000 },
  { id: "p04", name: "Сервисный контракт 12 мес", family: "Сервис", listPriceRub: 3_200_000 },
  { id: "p05", name: "Комплект уплотнений", family: "Материалы", listPriceRub: 420_000 },
  { id: "p06", name: "Пусконаладка линии", family: "Инжиниринг", listPriceRub: 5_400_000 },
]

export const ACCOUNTS: Account[] = [
  { id: "a01", name: "СеверСтрой Монтаж", segment: "construction", city: "Санкт-Петербург" },
  { id: "a02", name: "БалтГражданПроект", segment: "construction", city: "Калининград" },
  { id: "a03", name: "КарелМост", segment: "construction", city: "Петрозаводск" },
  { id: "a04", name: "ВолгаЭнерго Сеть", segment: "energy", city: "Самара" },
  { id: "a05", name: "КамаГидро Узел", segment: "energy", city: "Набережные Челны" },
  { id: "a06", name: "УралТепло Контур", segment: "energy", city: "Екатеринбург" },
  { id: "a07", name: "СибПар Генерация", segment: "energy", city: "Новосибирск" },
  { id: "a08", name: "КамаЛитьё", segment: "manufacturing", city: "Пермь" },
  { id: "a09", name: "ТулаМехСборка", segment: "manufacturing", city: "Тула" },
  { id: "a10", name: "ИжПромЛиния", segment: "manufacturing", city: "Ижевск" },
  { id: "a11", name: "ДонМаш Узел", segment: "manufacturing", city: "Ростов-на-Дону" },
  { id: "a12", name: "ТрансЛайн Логистик", segment: "logistics", city: "Москва" },
  { id: "a13", name: "НеваТерминал", segment: "logistics", city: "Санкт-Петербург" },
  { id: "a14", name: "ВолгаХаб", segment: "logistics", city: "Нижний Новгород" },
  { id: "a15", name: "ЮгСклад Поток", segment: "logistics", city: "Краснодар" },
  { id: "a16", name: "ПоморСтрой", segment: "construction", city: "Архангельск" },
  { id: "a17", name: "ЛадогаКаркас", segment: "construction", city: "Великий Новгород" },
  { id: "a18", name: "ОкаПромПарк", segment: "construction", city: "Рязань" },
  { id: "a19", name: "СтепьЭнерго", segment: "energy", city: "Волгоград" },
  { id: "a20", name: "БайкалСеть", segment: "energy", city: "Иркутск" },
  { id: "a21", name: "ВяткаСтан", segment: "manufacturing", city: "Киров" },
  { id: "a22", name: "АлтайАгрегат", segment: "manufacturing", city: "Барнаул" },
  { id: "a23", name: "КаспийТранс", segment: "logistics", city: "Астрахань" },
  { id: "a24", name: "СеверРейс", segment: "logistics", city: "Мурманск" },
]
