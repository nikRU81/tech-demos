import type {
  CompiledNotes,
  LegalCriterion,
  RouteVerdict,
  SearchRecord,
} from "@/data/types"
import { codeCovers, extractOkpd2 } from "@/engine/normalize"
import { findExactRecords } from "@/engine/search"

const ST1_VALIDITY =
  "Правила реестра, п. 33: запись на основании сертификата о происхождении действительна 3 года с даты формирования. Соглашение СНГ от 20.11.2009, п. 6.4: срок применения СТ-1 для режима свободной торговли ограничен 12 месяцами. Это не срок реестровой записи."

const ACT_VALIDITY =
  "Правила реестра, п. 33: запись на основании актов экспертизы действительна в течение периода соответствия, указанного в этих документах, но не более 5 лет со дня формирования."

const DRUG_VALIDITY =
  "Правила реестра, п. 33: запись на основании документа о стадиях производства действительна в течение срока его действия, но не более 3 лет."

function criterionFor(route: RouteVerdict["route"]): { criterion: LegalCriterion; text: string; label: string } {
  switch (route) {
    case "spic":
      return {
        criterion: "a",
        text: "Наличие специального инвестиционного контракта при условиях п. 1 «а».",
        label: "СПИК",
      }
    case "tpp_expertise_act":
      return {
        criterion: "b",
        text: "Акт экспертизы ТПП РФ о соответствии требованиям приложения, кроме раздела VIII.",
        label: "Акт экспертизы ТПП РФ",
      }
    case "tpp_assessment_act":
      return {
        criterion: "v",
        text: "Акт о проведении оценки ТПП РФ для продукции, сведения о которой уже включены в реестр, кроме раздела VIII.",
        label: "Акт о проведении оценки ТПП РФ",
      }
    case "st1_certificate":
      return {
        criterion: "g",
        text: "Сертификат о происхождении товара по форме СТ-1, если продукции нет в приложении.",
        label: "Сертификат СТ-1",
      }
    case "drug_production_stages":
      return {
        criterion: "d",
        text: "Документ Минпромторга о стадиях производства лекарственного средства для раздела VIII.",
        label: "Документ о стадиях производства лекарства",
      }
    default: {
      const exhaustive: never = route
      return exhaustive
    }
  }
}

function coveringRecords(records: SearchRecord[], code: string): SearchRecord[] {
  return records.filter((record) => {
    if (record.iz) return record.code === code
    return codeCovers(record.code, code)
  })
}

export function decideRoute(input: {
  query: string
  records: SearchRecord[]
  notes: CompiledNotes
  alreadyInRegistry?: boolean
  compositionChanged?: boolean
  spic?: boolean
}): RouteVerdict {
  const extracted = extractOkpd2(input.query)
  const example = extracted
    ? input.notes.outOfAppendix.find((row) => row.okpd2 === extracted.code)
    : undefined

  if (input.spic) {
    const meta = criterionFor("spic")
    return {
      inAppendix: Boolean(extracted && coveringRecords(input.records, extracted.code).length),
      route: "spic",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: "Правила реестра, п. 33: запись на основании СПИК действительна 3 года с даты формирования.",
      izCaveat: null,
      matches: extracted ? coveringRecords(input.records, extracted.code) : [],
      explanation: "Критерий «а» может быть самостоятельным основанием включения при действующем СПИК.",
    }
  }

  if (!extracted) {
    const meta = criterionFor("st1_certificate")
    return {
      inAppendix: false,
      route: "st1_certificate",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: ST1_VALIDITY,
      izCaveat: null,
      matches: [],
      explanation:
        "Код ОКПД2 не распознан. Для продукции, которой нет в приложении к ПП 719, применяется сертификат СТ-1 по п. 1 «г».",
    }
  }

  if (example) {
    const meta = criterionFor("st1_certificate")
    return {
      inAppendix: false,
      route: "st1_certificate",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: ST1_VALIDITY,
      izCaveat: example.izCaveat,
      matches: [],
      explanation: `${example.routeBasis} ${example.legalRef}`,
    }
  }

  const exact = findExactRecords(input.records, extracted.code)
  const covered = coveringRecords(input.records, extracted.code)
  const matches = exact.length > 0 ? exact : covered.filter((record) => codeCovers(record.code, extracted.code) || record.iz)

  if (matches.length === 0) {
    const meta = criterionFor("st1_certificate")
    return {
      inAppendix: false,
      route: "st1_certificate",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: ST1_VALIDITY,
      izCaveat:
        "Если в приложении есть позиция «из <код>», она покрывает только продукцию, названную в графе наименования (примечание 3). Совпадение родительского кода с префиксом «из» само по себе не включает все дочерние позиции.",
      matches: [],
      explanation:
        "Код отсутствует в приложении к ПП РФ № 719 ни как самостоятельная позиция, ни как покрытая позиция без «из». Маршрут: сертификат СТ-1 по Соглашению СНГ от 20.11.2009 и приказу ТПП РФ № 52.",
    }
  }

  const drug = matches.some((record) => record.route === "document_on_drug_production_stages")
  if (drug) {
    const meta = criterionFor("drug_production_stages")
    return {
      inAppendix: true,
      route: "drug_production_stages",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: DRUG_VALIDITY,
      izCaveat: matches.some((record) => record.iz)
        ? "Примечание 3: префикс «из» означает, что требования относятся только к товарам этого кода, названным в графе наименования."
        : null,
      matches,
      explanation: "Раздел VIII приложения. Критерий «д» п. 1 ПП 719.",
    }
  }

  if (input.alreadyInRegistry && input.compositionChanged) {
    const meta = criterionFor("tpp_assessment_act")
    return {
      inAppendix: true,
      route: "tpp_assessment_act",
      criterion: meta.criterion,
      criterionText: meta.text,
      routeLabel: meta.label,
      validity: ACT_VALIDITY,
      izCaveat: matches.some((record) => record.iz)
        ? "Примечание 3: префикс «из» означает, что требования относятся только к товарам этого кода, названным в графе наименования."
        : null,
      matches,
      explanation:
        "Продукция уже в реестре, и меняются операции или состав комплектующих. Нужен акт о проведении оценки (критерий «в») и заявка на изменение записи. Простое изменение по п. 18.1 не применяется (п. 18.3).",
    }
  }

  const meta = criterionFor("tpp_expertise_act")
  const izOnly = matches.every((record) => record.iz)
  return {
    inAppendix: true,
    route: "tpp_expertise_act",
    criterion: meta.criterion,
    criterionText: meta.text,
    routeLabel: meta.label,
    validity: ACT_VALIDITY,
    izCaveat: izOnly || matches.some((record) => record.iz)
      ? "Примечание 3: префикс «из» означает, что требования относятся только к товарам этого кода, названным в графе наименования. Промышленные роботы в разделе I указаны как из 28.99.39.200."
      : null,
    matches,
    explanation:
      "Продукция есть в приложении к ПП 719. Подтверждение соответствия выполняет акт экспертизы ТПП РФ (п. 1 «б», п. 1.2).",
  }
}
