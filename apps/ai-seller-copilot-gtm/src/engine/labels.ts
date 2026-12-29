import type { Channel, CoverageTier, Industry, IntentLabel } from './schema'

export const COMPANY_NAME = 'СеверПромСнаб'
export const PRODUCT_NAME = 'Копилот продавца и цифровой менеджер'
export const JOURNEY_LABEL = 'Этап 2 · С нужной моделью выхода на рынок'

export function industryLabel(industry: Industry): string {
  switch (industry) {
    case 'construction':
      return 'Строительство'
    case 'energy':
      return 'Энергетика'
    case 'manufacturing':
      return 'Производство'
    case 'logistics':
      return 'Логистика'
    default: {
      const exhaustive: never = industry
      return exhaustive
    }
  }
}

export function tierLabel(tier: CoverageTier): string {
  switch (tier) {
    case 'strategic':
      return 'Стратегический'
    case 'growth':
      return 'Рост'
    case 'transactional':
      return 'Транзакционный'
    default: {
      const exhaustive: never = tier
      return exhaustive
    }
  }
}

export function channelLabel(channel: Channel): string {
  switch (channel) {
    case 'field':
      return 'Полевой продавец'
    case 'inside':
      return 'Внутренние продажи'
    case 'digital':
      return 'Цифровой менеджер'
    default: {
      const exhaustive: never = channel
      return exhaustive
    }
  }
}

export function intentLabelRu(intent: IntentLabel): string {
  switch (intent) {
    case 'interested':
      return 'Интерес'
    case 'objection':
      return 'Возражение'
    case 'not_now':
      return 'Не сейчас'
    case 'unsubscribe':
      return 'Отказ от писем'
    default: {
      const exhaustive: never = intent
      return exhaustive
    }
  }
}

export function cadenceLabel(tier: CoverageTier): string {
  switch (tier) {
    case 'strategic':
      return 'еженедельно'
    case 'growth':
      return 'раз в две недели'
    case 'transactional':
      return 'ежемесячная цепочка'
    default: {
      const exhaustive: never = tier
      return exhaustive
    }
  }
}
