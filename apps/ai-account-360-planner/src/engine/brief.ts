import type { Account360 } from "./account360"
import type { Meeting } from "./schemas"
import type { RankedIntel } from "./retrieval"

export type Citation = {
  recordId: string
  label: string
}

export type MeetingBrief = {
  accountId: string
  meetingId: string
  headline: string
  brief: string
  pitchOutline: string[]
  citations: Citation[]
}

export function buildMeetingBrief(view: Account360, meeting: Meeting, intelHits: RankedIntel[]): MeetingBrief {
  const citations: Citation[] = []
  const intel = intelHits[0] ?? view.timeline[0]
  if (intel) {
    citations.push({ recordId: intel.id, label: intel.title })
  }
  const churn = view.churn.find((signal) => signal.kind === "volume_drop" || signal.kind === "lost_sku")
  if (churn) {
    citations.push({ recordId: `churn-${view.account.id}`, label: churn.reason })
  }
  const cross = view.crossSell[0]
  if (cross) {
    citations.push({ recordId: `xsell-${cross.productId}`, label: cross.reason })
  }
  const price = view.prices[0]
  if (price) {
    citations.push({
      recordId: `price-${price.productId}`,
      label: `${price.productName}: отклонение к медиане отрасли ${(price.vsPeer * 100).toFixed(1)}%`,
    })
  }

  const dropText = churn ? churn.reason : "Объём держится около базовой линии."
  const offer = cross ? `Предложить «${cross.productName}» с ожидаемой маржой ${Math.round(cross.expectedMarginRub).toLocaleString("ru-RU")} ₽ за полгода.` : "Кросс-селл по текущей корзине не выделяется."
  const intelText = intel ? `${intel.title}. ${intel.body}` : "Свежих внешних сигналов нет."

  const brief = [
    `Встреча «${meeting.title}» ${meeting.date} с ${view.account.name}.`,
    `Здоровье клиента ${view.healthScore} из 100. Выручка 24 месяцев ${Math.round(view.revenue24mRub).toLocaleString("ru-RU")} ₽.`,
    dropText,
    offer,
    intelText,
  ].join(" ")

  const pitchOutline = [
    `Открыть фактом: ${dropText}`,
    intel ? `Связать с внешним сигналом: ${intel.title} [${intel.id}]` : "Связать с текущим планом поставок.",
    cross ? `Питч: ${cross.productName}. ${cross.reason}` : "Питч: удержать текущую корзину и сервис.",
    price ? `Цена: ${price.productName}, ASP ${Math.round(price.accountAspRub).toLocaleString("ru-RU")} ₽ против медианы ${Math.round(price.peerAspRub).toLocaleString("ru-RU")} ₽.` : "Цена: держать коридор договора.",
    "Закрыть следующим шагом: согласовать пилот и дату повторной встречи.",
  ]

  return {
    accountId: view.account.id,
    meetingId: meeting.id,
    headline: `${view.account.name}: бриф к встрече ${meeting.date}`,
    brief,
    pitchOutline,
    citations,
  }
}
