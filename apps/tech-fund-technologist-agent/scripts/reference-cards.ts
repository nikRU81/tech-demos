import type { TechCardExtraction } from "../src/features/techcard/types";

export const OK_FLANGE_005: TechCardExtraction = {
  cardId: "ok-flange-005",
  documentTitle: "Операционная карта",
  part: {
    name: { value: "Фланец присоединительный", confidence: 1 },
    designation: { value: "Фланец Ф-200", confidence: 1 },
    material: { value: "Сталь 45", confidence: 1 },
  },
  declaredTotalTimeMin: { value: 34.5, confidence: 1 },
  operations: [
    {
      opNo: "005",
      name: { value: "Токарная с ЧПУ", confidence: 1 },
      equipment: { value: "Токарный станок с ЧПУ 16К20Ф3", confidence: 1 },
      tooling: [
        { value: "Резец проходной Т15К6", confidence: 1 },
        { value: "Патрон трёхкулачковый", confidence: 1 },
      ],
      materials: [
        {
          name: { value: "Заготовка круглая", confidence: 1 },
          qty: { value: 4.2, confidence: 1 },
          unit: { value: "кг", confidence: 1 },
        },
      ],
      transitions: [
        {
          no: 1,
          text: { value: "Установить заготовку, выверить", confidence: 1 },
          timeMin: { value: 3, confidence: 1 },
        },
        {
          no: 2,
          text: { value: "Точить наружный диаметр", confidence: 1 },
          timeMin: { value: 4.5, confidence: 1 },
        },
        {
          no: 3,
          text: { value: "Подрезать торец", confidence: 1 },
          timeMin: { value: 1, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 12, confidence: 1 },
      pieceTimeMin: { value: 8.5, confidence: 1 },
    },
    {
      opNo: "010",
      name: { value: "Токарная чистовая", confidence: 1 },
      equipment: { value: "Токарный станок с ЧПУ 16К20Ф3", confidence: 1 },
      tooling: [{ value: "Резец подрезной", confidence: 1 }],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Чистовая обработка посадочного места", confidence: 1 },
          timeMin: { value: 4, confidence: 1 },
        },
        {
          no: 2,
          text: { value: "Снять фаски", confidence: 1 },
          timeMin: { value: 2, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 8, confidence: 1 },
      pieceTimeMin: { value: 6, confidence: 1 },
    },
    {
      opNo: "015",
      name: { value: "Сверлильная", confidence: 1 },
      equipment: { value: "Сверлильный станок 2Н135", confidence: 1 },
      tooling: [{ value: "Сверло Ø12", confidence: 1 }],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Просверлить отверстия под крепёж", confidence: 1 },
          timeMin: { value: 5, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 6, confidence: 1 },
      pieceTimeMin: { value: 4, confidence: 1 },
    },
    {
      opNo: "020",
      name: { value: "Контрольная", confidence: 1 },
      equipment: { value: "Измерительный стол", confidence: 1 },
      tooling: [{ value: "Штангенциркуль 0–250", confidence: 1 }],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Контроль размеров", confidence: 1 },
          timeMin: { value: 3, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 2, confidence: 1 },
      pieceTimeMin: { value: 2.5, confidence: 1 },
    },
  ],
};

export const OK_VTULKA_015: TechCardExtraction = {
  cardId: "ok-vtulka-015",
  documentTitle: "Операционная карта",
  part: {
    name: { value: "Втулка распорная", confidence: 1 },
    designation: { value: "Втулка В-40", confidence: 1 },
    material: { value: "Бронза БрОФ10-1", confidence: 1 },
  },
  declaredTotalTimeMin: { value: 45, confidence: 1 },
  operations: [
    {
      opNo: "005",
      name: { value: "Токарная черновая", confidence: 1 },
      equipment: { value: "Токарный станок с ЧПУ 16К20Ф3", confidence: 1 },
      tooling: [{ value: "Резец проходной", confidence: 1 }],
      materials: [
        {
          name: { value: "Заготовка", confidence: 1 },
          qty: { value: 1.8, confidence: 1 },
          unit: { value: "кг", confidence: 1 },
        },
      ],
      transitions: [
        {
          no: 1,
          text: { value: "Точить наружный контур", confidence: 1 },
          timeMin: { value: 8, confidence: 1 },
        },
        {
          no: 2,
          text: { value: "Расточить отверстие", confidence: 1 },
          timeMin: { value: 7, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 10, confidence: 1 },
      pieceTimeMin: { value: 15, confidence: 1 },
    },
    {
      opNo: "010",
      name: { value: "Токарная чистовая", confidence: 1 },
      equipment: { value: "Токарный станок с ЧПУ 16К20Ф3", confidence: 1 },
      tooling: [{ value: "Резец расточной", confidence: 1 }],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Доводка посадки", confidence: 1 },
          timeMin: { value: 6, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 8, confidence: 1 },
      pieceTimeMin: { value: 7, confidence: 1 },
    },
    {
      opNo: "015",
      name: { value: "Слесарная / контроль", confidence: 1 },
      equipment: { value: "Слесарный верстак, измерительный стол", confidence: 1 },
      tooling: [
        { value: "Микрометр 25–50", confidence: 1 },
        { value: "Наждачная бумага P400", confidence: 1 },
      ],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Зачистить заусенцы", confidence: 1 },
          timeMin: { value: 3, confidence: 1 },
        },
        {
          no: 2,
          text: { value: "Контроль размеров", confidence: 1 },
          timeMin: { value: 4, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 8, confidence: 1 },
      pieceTimeMin: { value: 9.5, confidence: 1 },
    },
    {
      opNo: "020",
      name: { value: "Маркировка", confidence: 1 },
      equipment: { value: "Ударное клеймо", confidence: 1 },
      tooling: [{ value: "Клеймо цеха", confidence: 1 }],
      materials: [],
      transitions: [
        {
          no: 1,
          text: { value: "Поставить клеймо", confidence: 1 },
          timeMin: { value: 1, confidence: 1 },
        },
      ],
      setupTimeMin: { value: 2, confidence: 1 },
      pieceTimeMin: { value: 1, confidence: 1 },
    },
  ],
};