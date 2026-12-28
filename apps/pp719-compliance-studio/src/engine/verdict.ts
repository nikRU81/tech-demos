import type { ReadinessVerdict, RouteVerdict, ThresholdHit } from "@/data/types"

export function buildVerdict(input: {
  route: RouteVerdict | null
  localizationPass: boolean | null
  threshold: ThresholdHit | null
  gispPercent: number
  documentsReady: boolean
  supplierChanged: boolean
}): ReadinessVerdict {
  const blockers: string[] = []
  const actions: { title: string; timeline: string }[] = []
  const notes: string[] = [
    "С 01.01.2027 предприятия Ростеха отдают приоритет отечественным аналогам. Текст меморандума как отдельный официальный документ не получен; содержание взято из новостного сообщения Prometall от 27.12.2026 и статьи reestr-719.ru.",
  ]

  if (!input.route) {
    blockers.push("Не выбран код ОКПД2 и не определён маршрут подтверждения.")
    actions.push({ title: "Найти код в приложении к ПП 719 или зафиксировать маршрут СТ-1", timeline: "сразу" })
  }

  if (input.threshold?.status === "missing_in_source") {
    notes.push(input.threshold.caveat)
    actions.push({
      title: "Не подставлять порог на год, которого нет в таблице примечания. Дождаться опубликованной редакции.",
      timeline: "до подачи заявки",
    })
  }

  if (input.localizationPass === false) {
    blockers.push("После расчёта локализации или смены поставщика порог не выполнен.")
    actions.push({
      title: "Вернуть ключевые операции или комплектующие к подтверждённому российскому происхождению либо пересчитать акт",
      timeline: "до оформления акта ТПП",
    })
  }

  if (input.supplierChanged) {
    actions.push({
      title: "Если изменились операции или состав комплектующих, готовить акт о проведении оценки, а не только правку карточки (п. 18.3)",
      timeline: "п. 19: не ранее чем за 5 месяцев и не позднее чем за 3 месяца до конца календарного года",
    })
  }

  if (input.gispPercent < 80) {
    blockers.push(`Полнота карточки ГИСП ${input.gispPercent}% ниже рабочего порога аудита 80%.`)
    actions.push({
      title: "Опубликовать продукцию в каталоге ГИСП и закрыть обязательные поля реестровой записи и выписки",
      timeline: "Правила реестра, п. 6: каталог публикуется до заявки в реестр",
    })
  }

  if (!input.documentsReady) {
    blockers.push("Не отмечен полный комплект документов заявления и приложений ТПП.")
    actions.push({
      title: "Собрать пакет по п. 6 Правил реестра и п. 4.2–4.3 положения к приказу ТПП РФ № 52",
      timeline: "до подачи в ТПП",
    })
  }

  if (input.route?.route === "st1_certificate") {
    notes.push(
      "Для реестра запись по СТ-1 действует 3 года. Правило 12 месяцев относится к режиму свободной торговли, а не к сроку реестровой записи.",
    )
  }

  let color: ReadinessVerdict["color"] = "green"
  if (blockers.length > 0) color = "red"
  else if (input.threshold?.status === "missing_in_source" || input.gispPercent < 100) color = "amber"

  const title =
    color === "green"
      ? "Готово к контуру закупок с 01.01.2027"
      : color === "amber"
        ? "Условно готово: есть оговорки источника или незакрытые поля"
        : "Есть блокеры до подачи и до шорт-листа"

  return { color, title, blockers, actions, notes }
}
