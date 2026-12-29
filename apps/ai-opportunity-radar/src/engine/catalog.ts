import type {
  CompanySize,
  Industry,
  Product,
  ProductId,
  Region,
  Seller,
  SignalKind,
  TriggerKind,
} from './schemas'

export const INDUSTRY_LABEL: Record<Industry, string> = {
  construction: 'Строительство',
  energy: 'Энергетика',
  manufacturing: 'Производство',
  logistics: 'Логистика',
}

export const REGION_LABEL: Record<Region, string> = {
  cfo: 'ЦФО',
  szfo: 'СЗФО',
  yufo: 'ЮФО',
  pfo: 'ПФО',
  urfo: 'УрФО',
  sfo: 'СФО',
  dfo: 'ДФО',
  skfo: 'СКФО',
}

export const SIZE_LABEL: Record<CompanySize, string> = {
  mid: 'Средний',
  large: 'Крупный',
  enterprise: 'Холдинг',
}

export const SIGNAL_KIND_LABEL: Record<SignalKind, string> = {
  news: 'Новость',
  tender: 'Тендер',
  hiring: 'Найм',
  capex: 'Капвложения',
  site: 'Площадка',
  regulatory: 'Регуляторика',
}

export const TRIGGER_LABEL: Record<TriggerKind, string> = {
  capacity_expansion: 'Расширение мощности',
  new_site: 'Новая площадка',
  procurement_window: 'Окно закупки',
  maintenance_cycle: 'Цикл ТОиР',
  compliance_upgrade: 'Требование соответствия',
  leadership_change: 'Смена руководства',
  none: 'Слабый сигнал',
}

export const PRODUCTS: Product[] = [
  {
    id: 'pumps',
    name: 'Насосные агрегаты',
    adjacent: ['valves', 'maintenance', 'commissioning'],
    industries: ['energy', 'manufacturing', 'construction'],
    ticketMln: 18,
  },
  {
    id: 'valves',
    name: 'Запорная арматура',
    adjacent: ['pumps', 'maintenance'],
    industries: ['energy', 'manufacturing', 'construction'],
    ticketMln: 9,
  },
  {
    id: 'cables',
    name: 'Кабельные системы',
    adjacent: ['automation', 'commissioning'],
    industries: ['construction', 'energy', 'logistics'],
    ticketMln: 12,
  },
  {
    id: 'automation',
    name: 'Промышленная автоматика',
    adjacent: ['cables', 'commissioning', 'maintenance'],
    industries: ['manufacturing', 'energy', 'logistics'],
    ticketMln: 22,
  },
  {
    id: 'heat',
    name: 'Теплообменники',
    adjacent: ['pumps', 'maintenance'],
    industries: ['energy', 'manufacturing'],
    ticketMln: 16,
  },
  {
    id: 'commissioning',
    name: 'Инжиниринг и ПНР',
    adjacent: ['automation', 'pumps', 'cables'],
    industries: ['construction', 'energy', 'manufacturing', 'logistics'],
    ticketMln: 14,
  },
  {
    id: 'maintenance',
    name: 'Сервис ТОиР',
    adjacent: ['pumps', 'valves', 'heat'],
    industries: ['energy', 'manufacturing', 'logistics'],
    ticketMln: 7,
  },
  {
    id: 'composites',
    name: 'Композитные материалы',
    adjacent: ['commissioning'],
    industries: ['construction', 'manufacturing'],
    ticketMln: 11,
  },
]

export const PRODUCT_BY_ID: Record<ProductId, Product> = Object.fromEntries(
  PRODUCTS.map((product) => [product.id, product]),
) as Record<ProductId, Product>

export const SELLERS: Seller[] = [
  { id: 's-cfo', name: 'Ирина Кольцова', territory: 'cfo', capacity: 8 },
  { id: 's-szfo', name: 'Павел Ремизов', territory: 'szfo', capacity: 7 },
  { id: 's-yufo', name: 'Марина Ельцова', territory: 'yufo', capacity: 7 },
  { id: 's-pfo', name: 'Олег Сабиров', territory: 'pfo', capacity: 8 },
  { id: 's-urfo', name: 'Дарья Крутова', territory: 'urfo', capacity: 8 },
  { id: 's-sfo', name: 'Никита Ланской', territory: 'sfo', capacity: 7 },
  { id: 's-dfo', name: 'Елена Таврова', territory: 'dfo', capacity: 6 },
  { id: 's-skfo', name: 'Руслан Алиев', territory: 'skfo', capacity: 6 },
]

export const NAME_STEMS = [
  'Северный Контур',
  'Волжский Каркас',
  'Уральский Монтаж',
  'Балтийский Терминал',
  'Сибирский Поток',
  'Донской Каркас',
  'Камский Узел',
  'Ладожский Контур',
  'Печорский Ствол',
  'Ангарский Цех',
  'Кубанский Парк',
  'Вятский Контур',
  'Томский Стенд',
  'Амурский Ход',
  'Каспийский Причал',
  'Окский Двор',
  'Иртышский Блок',
  'Невский Контур',
  'Самарский Цех',
  'Пермский Контур',
]

export const NAME_TAILS = [
  'Пром',
  'Строй',
  'Энерго',
  'Логистик',
  'Инжиниринг',
  'Холдинг',
  'Снаб',
  'Сервис',
]

export const PERSON_FIRST = [
  'Андрей',
  'Сергей',
  'Наталья',
  'Ольга',
  'Виктор',
  'Екатерина',
  'Михаил',
  'Татьяна',
  'Алексей',
  'Юлия',
]

export const PERSON_LAST = [
  'Савельев',
  'Громова',
  'Нестеров',
  'Белова',
  'Крылов',
  'Зуева',
  'Фролов',
  'Ершова',
  'Панин',
  'Лапина',
]

export const ROLES = [
  { role: 'Технический директор', influence: 'technical' as const },
  { role: 'Директор по закупкам', influence: 'economic' as const },
  { role: 'Главный инженер', influence: 'technical' as const },
  { role: 'Руководитель проектов', influence: 'user' as const },
  { role: 'Финансовый директор', influence: 'economic' as const },
]

export const TRIGGER_PROTOTYPES: Record<Exclude<TriggerKind, 'none'>, string[]> = {
  capacity_expansion: [
    'компания увеличивает мощность цеха и расширяет производство',
    'рост выпуска требует нового оборудования',
  ],
  new_site: [
    'открытие новой площадки или завода',
    'запуск нового терминала или строительной площадки',
  ],
  procurement_window: [
    'объявлен тендер на поставку оборудования',
    'закупочная процедура и конкурс поставщиков',
  ],
  maintenance_cycle: [
    'плановый ремонт и сервис оборудования',
    'остановочный ремонт и замена узлов',
  ],
  compliance_upgrade: [
    'новые требования промышленной безопасности',
    'регулятор требует модернизацию систем',
  ],
  leadership_change: [
    'назначен новый технический директор',
    'смена руководства закупок',
  ],
}

export const KIND_TRIGGER: Record<SignalKind, TriggerKind> = {
  news: 'capacity_expansion',
  tender: 'procurement_window',
  hiring: 'capacity_expansion',
  capex: 'capacity_expansion',
  site: 'new_site',
  regulatory: 'compliance_upgrade',
}
