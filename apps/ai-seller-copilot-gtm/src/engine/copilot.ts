import MiniSearch from 'minisearch'
import { formatPct, formatRub } from './format'
import { industryLabel } from './labels'
import type { Account, AccountFact, Citation, Opportunity } from './schema'

export type RetrievedFact = AccountFact & { score: number }

export type OpportunityVerdict = {
  opportunityId: string
  fit: 'strong' | 'conditional' | 'weak'
  reasons: string[]
  citations: Citation[]
}

export type CopilotBrief = {
  accountId: string
  opportunityId: string
  verdict: OpportunityVerdict
  valueProposition: string
  outreach: string
  nextBestAction: string
  citations: Citation[]
  retrieved: RetrievedFact[]
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-zа-яё0-9]+/i)
    .filter((token) => token.length > 1)
}

export function buildFactIndex(facts: AccountFact[]): MiniSearch<AccountFact> {
  const index = new MiniSearch<AccountFact>({
    fields: ['text', 'kind'],
    storeFields: ['id', 'accountId', 'kind', 'text'],
    tokenize,
  })
  index.addAll(facts)
  return index
}

export function retrieveFacts(
  index: MiniSearch<AccountFact>,
  query: string,
  accountId: string,
  limit = 4,
): RetrievedFact[] {
  return index
    .search(query, { prefix: true, filter: (result) => result.accountId === accountId })
    .slice(0, limit)
    .map((hit) => ({
      id: String(hit.id),
      accountId: String(hit.accountId),
      kind: hit.kind as AccountFact['kind'],
      text: String(hit.text),
      score: hit.score,
    }))
}

function citationFrom(fact: AccountFact): Citation {
  return {
    factId: fact.id,
    accountId: fact.accountId,
    quote: fact.text,
  }
}

export function validateOpportunity(account: Account, opportunity: Opportunity): OpportunityVerdict {
  const reasons: string[] = []
  const citations: Citation[] = []
  const need = account.facts.find((fact) => fact.kind === 'need')
  const risk = account.facts.find((fact) => fact.kind === 'risk')
  const history = account.facts.find((fact) => fact.kind === 'history')
  if (need) citations.push(citationFrom(need))
  if (risk) citations.push(citationFrom(risk))
  if (history) citations.push(citationFrom(history))

  if (opportunity.accountId !== account.id) {
    reasons.push('возможность привязана к другому счёту')
  }
  if (opportunity.amountRub > account.annualPotentialRub * 0.8) {
    reasons.push('сумма близка к годовому потенциалу и требует поэтапной защиты')
  } else {
    reasons.push(`сумма ${formatRub(opportunity.amountRub)} укладывается в потенциал ${formatRub(account.annualPotentialRub)}`)
  }
  if (account.conversionLikelihood < 0.28) {
    reasons.push('вероятность сделки ниже порога квалификации')
  } else {
    reasons.push(`вероятность сделки ${formatPct(account.conversionLikelihood)} достаточна для подготовки питча`)
  }
  if (opportunity.requestedDiscountPct > account.marginPct * 0.45) {
    reasons.push('запрошенная скидка съедает маржу')
  }
  if (account.lastOrderDaysAgo > 180) {
    reasons.push('последний заказ был давно, нужен повторный вход через инженера')
  }

  let fit: OpportunityVerdict['fit'] = 'strong'
  if (account.conversionLikelihood < 0.28 || opportunity.requestedDiscountPct > 0.12) {
    fit = 'conditional'
  }
  if (opportunity.accountId !== account.id || account.conversionLikelihood < 0.16) {
    fit = 'weak'
  }

  return {
    opportunityId: opportunity.id,
    fit,
    reasons,
    citations,
  }
}

export function draftBrief(
  account: Account,
  opportunity: Opportunity,
  retrieved: RetrievedFact[],
): CopilotBrief {
  const verdict = validateOpportunity(account, opportunity)
  const facts = retrieved.length > 0 ? retrieved : account.facts.slice(0, 3)
  const citations = facts.map(citationFrom)
  const need = account.facts.find((fact) => fact.kind === 'need')?.text ?? 'потребность в снабжении'
  const constraint = account.facts.find((fact) => fact.kind === 'constraint')?.text ?? 'ограничения площадки'
  const contact = `${account.contactName}, ${account.contactRole}`

  const valueProposition = [
    `${account.name} в отрасли «${industryLabel(account.industry)}» закрывает задачу: ${need}.`,
    `СеверПромСнаб закрывает поставку с маржой ${formatPct(account.marginPct)} и учитывает ограничение: ${constraint}.`,
    `Для ${contact} предлагаем пилот на ${formatRub(Math.round(opportunity.amountRub * 0.18))} с инженерным сопровождением.`,
  ].join(' ')

  const outreach = [
    `${account.contactName}, добрый день.`,
    `По ${account.name} видим задачу: ${need}.`,
    `Готовы дать расчёт под ограничение «${constraint}» и слот с инженером на этой неделе.`,
    `Если приоритет живой, подтвердите удобное окно.`,
  ].join(' ')

  const nextBestAction =
    verdict.fit === 'strong'
      ? `Назначить встречу с ${account.contactName} и вынести питч по ${opportunity.title}.`
      : verdict.fit === 'conditional'
        ? `Снять возражение по скидке ${formatPct(opportunity.requestedDiscountPct)} и пересчитать пакет без потери маржи.`
        : `Вернуть возможность в квалификацию и уточнить бюджет у ${account.contactRole}.`

  return {
    accountId: account.id,
    opportunityId: opportunity.id,
    verdict,
    valueProposition,
    outreach,
    nextBestAction,
    citations,
    retrieved: facts.map((fact, index) => ({
      ...fact,
      score: 'score' in fact ? Number(fact.score) : facts.length - index,
    })),
  }
}

export function runCopilot(account: Account, opportunity: Opportunity, query?: string): CopilotBrief {
  const index = buildFactIndex(account.facts)
  const retrieved = retrieveFacts(
    index,
    query ?? `${opportunity.title} ${account.facts[0]?.text ?? ''}`,
    account.id,
  )
  return draftBrief(account, opportunity, retrieved)
}
