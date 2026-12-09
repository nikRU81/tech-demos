export const BUSINESS_CONFIG = {
  label: "учебные данные",
  programmePartsPerMonth: 500,
  batchSize: 50,
  shiftHours: 8,
  shiftsPerDay: 2,
  workingDaysPerMonth: 21,
  machines: [
    {
      id: "lathe",
      name: "Токарный станок с ЧПУ",
      fundHoursPerMonth: 320,
      rateRubPerHour: 1800,
    },
    {
      id: "mill",
      name: "Фрезерно-сверлильный станок",
      fundHoursPerMonth: 300,
      rateRubPerHour: 1500,
    },
    {
      id: "bench",
      name: "Слесарный верстак / контроль",
      fundHoursPerMonth: 340,
      rateRubPerHour: 900,
    },
  ],
  equipmentToMachine: {
    "токарный станок с чпу 16к20ф3": "lathe",
    "фрезерно-сверлильный станок 6р82": "mill",
    "слесарный верстак, измерительный стол": "bench",
  } as Record<string, string>,
  materialPriceRubPerKg: {
    "сталь 45": 120,
    "бронза броф10-1": 850,
  } as Record<string, number>,
} as const;