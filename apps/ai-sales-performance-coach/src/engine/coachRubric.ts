import MiniSearch from "minisearch"
import type {
  CoachIntent,
  CoachNode,
  CoachScenario,
  CoachScenarioId,
  IntentMatch,
  RubricScore,
} from "./types"

export const SCENARIOS: CoachScenario[] = [
  {
    id: "discount",
    title: "Переговоры о скидке",
    persona: "Игорь Мельников",
    role: "директор по закупкам «КамаЛитьё»",
    goal: "Удержать цену сервисного контракта и закрыть следующий шаг.",
    openingNodeId: "d1",
    nodes: [
      {
        id: "d1",
        buyerLine:
          "Насос нам нужен, но ваша цена выше прошлогоднего контракта. Дайте 15% и подпишем на этой неделе.",
        intents: [
          {
            id: "d1-discover",
            label: "Уточнить базу сравнения",
            exemplars: [
              "С чем сравниваете прошлогоднюю цену и какой объём простоя вы закладываете",
              "Какие статьи входят в прошлогодний контракт и что изменилось в режиме работы линии",
              "Давайте разберём состав цены прошлого года и текущие требования к сервису",
            ],
            buyerReply:
              "В прошлом году был только выезд по аварии. Сейчас линия стоит каждые две недели, нам нужен запасной насос на площадке.",
            nextNodeId: "d2",
            quality: "strong",
          },
          {
            id: "d1-concede",
            label: "Сразу отдать скидку",
            exemplars: [
              "Хорошо дадим 15 процентов лишь бы закрыть сделку",
              "Могу согласовать 15 скидки если подпишете сегодня",
              "Ладно снижаем цену на 15",
            ],
            buyerReply: "Отлично, тогда 15% фиксируем. Пришлите договор сегодня.",
            nextNodeId: null,
            quality: "weak",
          },
          {
            id: "d1-defend",
            label: "Защитить ценность без торга",
            exemplars: [
              "Скидку дать не можем цена окончательная",
              "Мы не двигаемся по цене это прайс",
              "Дешевле не будет берите как есть",
            ],
            buyerReply: "Тогда я пойду к другому поставщику. У них уже есть предложение дешевле.",
            nextNodeId: "d2",
            quality: "mixed",
          },
        ],
      },
      {
        id: "d2",
        buyerLine:
          "Если простой линии стоит нам 1,8 млн в месяц, почему я должен платить полную цену за ваш контракт?",
        intents: [
          {
            id: "d2-value",
            label: "Посчитать эффект простоя",
            exemplars: [
              "Один предотвращённый простой окупает контракт за месяц давайте посчитаем на ваших цифрах",
              "При простое 1,8 млн контракт дешевле одного срыва отгрузки",
              "Давайте сравним стоимость контракта и стоимость двух простоев в квартал",
            ],
            buyerReply: "Цифра сходится. Готов обсуждать запасной насос и срок реакции 8 часов.",
            nextNodeId: "d3",
            quality: "strong",
          },
          {
            id: "d2-soft",
            label: "Уйти в общую презентацию",
            exemplars: [
              "У нас высокое качество и надёжные поставки",
              "Мы давно на рынке и нас рекомендуют",
              "Наше оборудование самое современное",
            ],
            buyerReply: "Это я уже слышал. Мне нужна экономика, не лозунг.",
            nextNodeId: "d3",
            quality: "weak",
          },
        ],
      },
      {
        id: "d3",
        buyerLine: "Хорошо. Что предлагаете зафиксировать до пятницы?",
        intents: [
          {
            id: "d3-next",
            label: "Закрыть конкретный следующий шаг",
            exemplars: [
              "В четверг в 11 пришлю расчёт окупаемости и проект договора без скидки 15",
              "Давайте в пятницу в 10 созвонимся с вашим главным инженером и зафиксируем срок реакции",
              "Завтра подготовлю спецификацию запасного насоса и слот на обследование площадки",
            ],
            buyerReply: "Договорились. Жду расчёт в четверг до обеда.",
            nextNodeId: null,
            quality: "strong",
          },
          {
            id: "d3-vague",
            label: "Отложить без даты",
            exemplars: [
              "Я подумаю и вернусь позже",
              "Давайте ещё раз всё взвесим",
              "Напишу когда будет время",
            ],
            buyerReply: "Без даты я не держу слот. Напишите, когда будете готовы.",
            nextNodeId: null,
            quality: "weak",
          },
        ],
      },
    ],
  },
  {
    id: "pitch",
    title: "Питч продукта",
    persona: "Лариса Гущина",
    role: "главный инженер «ВолгаЭнерго Сеть»",
    goal: "Показать, как шкаф КИПиА снижает ложные остановы.",
    openingNodeId: "p1",
    nodes: [
      {
        id: "p1",
        buyerLine: "У нас уже стоит шкаф другого завода. Зачем менять то, что работает?",
        intents: [
          {
            id: "p1-need",
            label: "Выяснить текущие сбои",
            exemplars: [
              "Сколько ложных остановов было за квартал и кто их разбирает ночью",
              "Какие аварии ваш шкаф не отличает от реальных отказов",
              "Где сейчас теряется время между сигналом и выездом бригады",
            ],
            buyerReply: "За квартал 11 ложных остановов. Ночная смена каждый раз поднимает всю бригаду.",
            nextNodeId: "p2",
            quality: "strong",
          },
          {
            id: "p1-feature",
            label: "Сразу перечислить функции",
            exemplars: [
              "У нас современный контроллер и красивый интерфейс",
              "Шкаф поддерживает все протоколы и имеет сертификаты",
              "Это новое поколение оборудования",
            ],
            buyerReply: "Сертификаты есть и у текущего шкафа. В чём разница для смены?",
            nextNodeId: "p2",
            quality: "weak",
          },
        ],
      },
      {
        id: "p2",
        buyerLine: "11 остановов. Как ваш шкаф это сократит на практике?",
        intents: [
          {
            id: "p2-proof",
            label: "Связать функцию с потерями",
            exemplars: [
              "Фильтр дребезга и журнал событий снимают ложные выезды оценка 11 остановов это около 6 часов бригады",
              "На похожем узле ложные остановы упали с 9 до 2 за квартал",
              "Давайте посчитаем стоимость 11 ночных выездов против цены шкафа",
            ],
            buyerReply: "Если подтвердите на нашем журнале событий, я вынесу вопрос на техсовет.",
            nextNodeId: "p3",
            quality: "strong",
          },
          {
            id: "p2-claim",
            label: "Обещать без расчёта",
            exemplars: [
              "Наш шкаф просто лучше и надёжнее",
              "Ложных срабатываний не будет совсем",
              "Все клиенты довольны",
            ],
            buyerReply: "Без цифр техсовет это не пропустит.",
            nextNodeId: "p3",
            quality: "weak",
          },
        ],
      },
      {
        id: "p3",
        buyerLine: "Что нужно от нас, чтобы проверить гипотезу?",
        intents: [
          {
            id: "p3-next",
            label: "Назначить разбор журнала",
            exemplars: [
              "Пришлите журнал за квартал до среды я верну разбор ложных остановов в пятницу",
              "Давайте во вторник на площадке снимем три типовых события вместе с вашей сменой",
              "Нужен доступ к трём последним авариям и 40 минут с диспетчером",
            ],
            buyerReply: "Журнал пришлю завтра. В пятницу жду разбор.",
            nextNodeId: null,
            quality: "strong",
          },
        ],
      },
    ],
  },
  {
    id: "objection",
    title: "Работа с возражением",
    persona: "Роман Ершов",
    role: "руководитель логистики «ТрансЛайн Логистик»",
    goal: "Снять страх срыва поставок уплотнений.",
    openingNodeId: "o1",
    nodes: [
      {
        id: "o1",
        buyerLine: "Вы уже срывали нам поставку весной. Почему сейчас будет иначе?",
        intents: [
          {
            id: "o1-ack",
            label: "Признать срыв и разобрать причину",
            exemplars: [
              "Да весенний срыв был на нашей стороне из-за одной партии уплотнений давайте разберём что изменили",
              "Признаю задержку в апреле тогда не было страхового запаса на вашем хабе",
              "Срыв был и это наша ответственность расскажу какие три меры уже стоят",
            ],
            buyerReply: "Хорошо, что не спорите. Какие меры конкретно?",
            nextNodeId: "o2",
            quality: "strong",
          },
          {
            id: "o1-deny",
            label: "Оспорить претензию",
            exemplars: [
              "Это была вина перевозчика мы не при чём",
              "Вы сами поздно подтвердили заявку",
              "Такого срыва не было в наших данных",
            ],
            buyerReply: "Тогда разговора нет. Претензия закрыта не будет.",
            nextNodeId: "o2",
            quality: "weak",
          },
        ],
      },
      {
        id: "o2",
        buyerLine: "Если снова будет брак в партии, кто платит простой терминала?",
        intents: [
          {
            id: "o2-handle",
            label: "Предложить измеримую гарантию",
            exemplars: [
              "В договоре фиксируем замену за 48 часов и штраф за простой терминала",
              "Держим страховой запас на НеваТерминал и закрываем брак без ожидания новой партии",
              "Готовы прописать SLA 48 часов и компенсацию часа простоя",
            ],
            buyerReply: "SLA 48 часов меня устраивает, если запас реально лежит у нас.",
            nextNodeId: "o3",
            quality: "strong",
          },
          {
            id: "o2-vague",
            label: "Ответить обещанием без механизма",
            exemplars: [
              "Мы постараемся больше так не делать",
              "Будем внимательнее к качеству",
              "Такого больше не повторится",
            ],
            buyerReply: "Старание я уже слышал весной.",
            nextNodeId: "o3",
            quality: "weak",
          },
        ],
      },
      {
        id: "o3",
        buyerLine: "Когда покажете запас на терминале?",
        intents: [
          {
            id: "o3-next",
            label: "Назначить осмотр запаса",
            exemplars: [
              "В среду в 15 на НеваТерминал покажем ячейку запаса и акт закладки",
              "Завтра пришлю фото ячейки и серийные номера комплектов",
              "Давайте в четверг примем запас вместе с вашим кладовщиком",
            ],
            buyerReply: "Среда 15:00 подходит. Жду акт.",
            nextNodeId: null,
            quality: "strong",
          },
        ],
      },
    ],
  },
  {
    id: "value",
    title: "Ценностная история",
    persona: "Нина Савельева",
    role: "финансовый директор «ТулаМехСборка»",
    goal: "Перевести разговор с цены пусконаладки на стоимость срыва запуска линии.",
    openingNodeId: "v1",
    nodes: [
      {
        id: "v1",
        buyerLine: "Пусконаладка у вас дороже местного подрядчика на 22%. Чем это оправдано?",
        intents: [
          {
            id: "v1-discover",
            label: "Уточнить цену срыва запуска",
            exemplars: [
              "Во что вам обходится неделя сдвига запуска линии и кто несёт штраф перед заказчиком",
              "Какой объём выпуска теряется если линия встанет на приёмке",
              "Сколько стоит день простоя новой линии для вашего плана квартала",
            ],
            buyerReply: "День простоя новой линии около 2,4 млн. Штраф заказчику ещё сверху.",
            nextNodeId: "v2",
            quality: "strong",
          },
          {
            id: "v1-price",
            label: "Спорить только о цене",
            exemplars: [
              "Мы можем немного подвинуться по цене пусконаладки",
              "Давайте сравним только ставки часа",
              "Местный подрядчик просто демпингует",
            ],
            buyerReply: "Тогда я останусь с местным подрядчиком. Разница очевидна.",
            nextNodeId: "v2",
            quality: "weak",
          },
        ],
      },
      {
        id: "v2",
        buyerLine: "2,4 млн в день. Как ваша наладка снижает риск срыва?",
        intents: [
          {
            id: "v2-story",
            label: "Рассказать историю с цифрой",
            exemplars: [
              "На КамаЛитьё мы закрыли наладку за 9 дней вместо плановых 16 и линия вышла в график",
              "Наш чек-лист приёмки ловит ошибки КИПиА до пуска это экономит хотя бы два дня",
              "Один сохранённый день 2,4 млн перекрывает разницу в цене наладки",
            ],
            buyerReply: "Если дадите контакт КамаЛитьё и план на 9 дней, я вынесу на инвесткомитет.",
            nextNodeId: "v3",
            quality: "strong",
          },
          {
            id: "v2-generic",
            label: "Общая история без цифры",
            exemplars: [
              "Мы всегда делаем качественно и в срок",
              "У нас опытные инженеры",
              "Клиенты нам доверяют",
            ],
            buyerReply: "Инвесткомитет не принимает слово качественно.",
            nextNodeId: "v3",
            quality: "weak",
          },
        ],
      },
      {
        id: "v3",
        buyerLine: "Что отправите мне до инвесткомитета в понедельник?",
        intents: [
          {
            id: "v3-next",
            label: "Закрыть пакет к комитету",
            exemplars: [
              "В пятницу пришлю план на 9 дней расчёт одного сохранённого дня и контакт площадки",
              "До пятницы 16:00 будет письмо с экономикой и графиком наладки",
              "Завтра согласуем слот с главным инженером и я приложу расчёт к пакету",
            ],
            buyerReply: "Жду пакет в пятницу до 16:00.",
            nextNodeId: null,
            quality: "strong",
          },
        ],
      },
    ],
  },
]

export function getScenario(id: CoachScenarioId): CoachScenario {
  const scenario = SCENARIOS.find((item) => item.id === id)
  if (!scenario) throw new Error(`Нет сценария ${id}`)
  return scenario
}

export function getNode(scenario: CoachScenario, nodeId: string): CoachNode {
  const node = scenario.nodes.find((item) => item.id === nodeId)
  if (!node) throw new Error(`Нет узла ${nodeId}`)
  return node
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ё/g, "е")
    .split(/[^a-zа-я0-9]+/i)
    .filter((token) => token.length > 2)
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i += 1) {
    dot += a[i]! * b[i]!
    na += a[i]! * a[i]!
    nb += b[i]! * b[i]!
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

function intentDocument(intent: CoachIntent): { id: string; text: string } {
  return { id: intent.id, text: `${intent.label} ${intent.exemplars.join(" ")}` }
}

export function matchIntentBm25(node: CoachNode, reply: string): IntentMatch {
  const mini = new MiniSearch<{ id: string; text: string }>({
    fields: ["text"],
    searchOptions: { prefix: true, fuzzy: 0.2 },
  })
  mini.addAll(node.intents.map(intentDocument))
  const hits = mini.search(reply)
  const best = hits[0]
  const intent = node.intents.find((item) => item.id === best?.id) ?? node.intents[0]!
  const score = best ? Math.min(1, best.score / 8) : 0.15
  return {
    intentId: intent.id,
    label: intent.label,
    score,
    engine: "bm25",
    quality: intent.quality,
    buyerReply: intent.buyerReply,
    nextNodeId: intent.nextNodeId,
  }
}

export function matchIntentEmbeddings(
  node: CoachNode,
  replyVec: number[],
  exemplarVecs: Record<string, number[][]>,
): IntentMatch {
  let best: { intent: CoachIntent; score: number } | null = null
  for (const intent of node.intents) {
    const vecs = exemplarVecs[intent.id] ?? []
    const score = vecs.reduce((max, vec) => Math.max(max, cosine(replyVec, vec)), 0)
    if (!best || score > best.score) best = { intent, score }
  }
  const chosen = best ?? { intent: node.intents[0]!, score: 0 }
  return {
    intentId: chosen.intent.id,
    label: chosen.intent.label,
    score: chosen.score,
    engine: "embeddings",
    quality: chosen.intent.quality,
    buyerReply: chosen.intent.buyerReply,
    nextNodeId: chosen.intent.nextNodeId,
  }
}

const DISCOVERY = ["сколько", "какой", "какие", "почему", "с чем", "где", "кто", "уточн", "разбер", "журнал", "простой"]
const VALUE = ["млн", "окуп", "день", "час", "эконом", "стоим", "простой", "штраф", "квартал", "расчет", "расчёт"]
const OBJECTION = ["призна", "понимаю", "давайте", "sla", "штраф", "замен", "запас", "гарант", "ответствен"]
const NEXT = ["завтра", "четверг", "пятниц", "сред", "вторник", "понедель", "пришлю", "созвон", "встрет", "в 1", "в 9", "в 10", "в 11", "в 15", "в 16"]

function hitScore(text: string, needles: string[]): number {
  const hay = text.toLowerCase().replace(/ё/g, "е")
  const hits = needles.filter((needle) => hay.includes(needle)).length
  return Math.min(1, hits / 3)
}

export function scoreReply(reply: string, match: IntentMatch): RubricScore {
  const discovery = Math.max(hitScore(reply, DISCOVERY), match.quality === "strong" && match.label.toLowerCase().includes("уточ") ? 0.7 : 0)
  const value = Math.max(hitScore(reply, VALUE), /\d/.test(reply) ? 0.55 : 0)
  const objection = Math.max(hitScore(reply, OBJECTION), match.quality === "strong" ? 0.45 : 0.15)
  const nextStep = hitScore(reply, NEXT)
  const qualityBoost = match.quality === "strong" ? 0.18 : match.quality === "mixed" ? 0.05 : -0.08
  const total = Math.max(
    0,
    Math.min(1, (discovery + value + objection + nextStep) / 4 + qualityBoost + match.score * 0.1),
  )
  const feedback: string[] = []
  if (discovery < 0.4) feedback.push("Сначала уточните базу сравнения, простой или текущий процесс. Без этого цена спорит сама с собой.")
  if (value < 0.4) feedback.push("Назовите цифру: день простоя, срок реакции или экономию на выездах.")
  if (objection < 0.4) feedback.push("Возражение лучше признать и закрыть механизмом: SLA, запас, штраф.")
  if (nextStep < 0.4) feedback.push("Зафиксируйте следующий шаг с датой и артефактом, не «вернусь позже».")
  if (feedback.length === 0) feedback.push("Ответ держит квалификацию, цифру и следующий шаг. Можно усиливать только точность формулировки.")
  return {
    discovery: round2(discovery),
    value: round2(value),
    objection: round2(objection),
    nextStep: round2(nextStep),
    total: round2(total),
    feedback,
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function lexicalOverlap(a: string, b: string): number {
  const left = new Set(tokenize(a))
  const right = new Set(tokenize(b))
  if (left.size === 0 || right.size === 0) return 0
  let inter = 0
  for (const token of left) if (right.has(token)) inter += 1
  return inter / Math.sqrt(left.size * right.size)
}
