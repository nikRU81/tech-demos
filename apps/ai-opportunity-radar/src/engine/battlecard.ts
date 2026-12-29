import { INDUSTRY_LABEL, PRODUCT_BY_ID, REGION_LABEL, TRIGGER_LABEL } from './catalog'
import type { LLMProvider } from './llm'
import type { Battlecard, Company, Opportunity, Signal } from './schemas'

function clip(text: string, max = 140): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

export function buildBattlecard(
  opportunity: Opportunity,
  company: Company,
  signals: Signal[],
): Battlecard {
  const product = PRODUCT_BY_ID[opportunity.productId]
  const related = signals.filter((signal) => opportunity.signalIds.includes(signal.id)).slice(0, 3)
  const citations = related.map((signal) => ({
    signalId: signal.id,
    quote: clip(signal.body),
    source: signal.source,
  }))
  if (citations.length === 0) {
    citations.push({
      signalId: opportunity.signalIds[0] ?? 'sig-none',
      quote: 'Карточка собрана по профилю аккаунта без отдельной цитаты.',
      source: 'Карточка аккаунта',
    })
  }
  const economic = company.decisionMakers.find((maker) => maker.influence === 'economic') ?? company.decisionMakers[0]
  const technical = company.decisionMakers.find((maker) => maker.influence === 'technical') ?? economic
  const trigger = TRIGGER_LABEL[opportunity.trigger]
  const who = `${company.name}, ${INDUSTRY_LABEL[company.industry]}, ${REGION_LABEL[company.region]}. Экономический ЛПР: ${economic?.name ?? 'не указан'} (${economic?.role ?? 'роль не указана'}). Технический контакт: ${technical?.name ?? 'не указан'}.`
  const what = `Предложить «${product.name}» как ${opportunity.whitespace ? 'whitespace' : 'расширение текущей поставки'}. Оценка сделки ${opportunity.estimatedMln} млн руб.`
  const why = `Сейчас открыто окно «${trigger}». Сводный балл ${opportunity.score}: ценность ${opportunity.valuePotential}, соответствие ${opportunity.fit}, срок ${opportunity.timing}, конверсия ${opportunity.conversion}.`
  const play =
    opportunity.trigger === 'procurement_window'
      ? 'Зайти в конкурс с коротким техническим пакетом и референсом по отрасли.'
      : opportunity.trigger === 'new_site'
        ? 'Предложить пакет ПНР и поставки на первый этап площадки.'
        : opportunity.trigger === 'compliance_upgrade'
          ? 'Собрать план соответствия и спецификацию замены узлов.'
          : 'Назначить встречу с техническим директором и зафиксировать карту потребностей.'
  const angle = related[0]
    ? `Опереться на сигнал «${related[0].title}» и не начинать с общей презентации каталога.`
    : 'Опереться на профиль аккаунта и смежный продукт.'
  const firstMessage = `${economic?.name ?? 'Коллеги'}, добрый день. По сигналу «${related[0]?.title ?? company.name}» видим окно для «${product.name}». Готовы за 30 минут разобрать состав поставки и срок. Удобно на этой неделе?`

  return {
    opportunityId: opportunity.id,
    who,
    what,
    why,
    play,
    angle,
    firstMessage,
    citations,
  }
}

export async function maybeRewriteBattlecard(
  card: Battlecard,
  provider: LLMProvider,
): Promise<Battlecard> {
  if (!provider.enabled) return card
  const rewritten = await provider.complete(
    `Собери первое сообщение продавца на русском по фактам:\n${card.why}\n${card.citations.map((item) => item.quote).join('\n')}`,
  )
  if (!rewritten.trim()) return card
  return { ...card, firstMessage: rewritten.trim() }
}
