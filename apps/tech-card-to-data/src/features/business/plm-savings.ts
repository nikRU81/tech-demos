export const PLM_ARCHIVE_CONFIG = {
  label: "учебные данные",
  cardsCount: 30_000,
  manualHoursPerCard: 2,
  reviewHoursPerCard: 15 / 60,
  technologistsCount: 20,
  hoursPerTechnologistPerMonth: 137.5,
  hourlyRateRub: 1500,
} as const;

export type PlmSavingsResult = {
  manualTotalHours: number;
  reviewTotalHours: number;
  savedHours: number;
  manualCalendarMonths: number;
  reviewCalendarMonths: number;
  savedCalendarMonths: number;
  savedCostRub: number;
};

export function computePlmSavings(): PlmSavingsResult {
  const manualTotalHours =
    PLM_ARCHIVE_CONFIG.cardsCount * PLM_ARCHIVE_CONFIG.manualHoursPerCard;
  const reviewTotalHours =
    PLM_ARCHIVE_CONFIG.cardsCount * PLM_ARCHIVE_CONFIG.reviewHoursPerCard;
  const savedHours = manualTotalHours - reviewTotalHours;

  const teamMonthlyHours =
    PLM_ARCHIVE_CONFIG.technologistsCount *
    PLM_ARCHIVE_CONFIG.hoursPerTechnologistPerMonth;

  const manualCalendarMonths = manualTotalHours / teamMonthlyHours;
  const reviewCalendarMonths = reviewTotalHours / teamMonthlyHours;
  const savedCalendarMonths = manualCalendarMonths - reviewCalendarMonths;

  const savedCostRub = savedHours * PLM_ARCHIVE_CONFIG.hourlyRateRub;

  return {
    manualTotalHours,
    reviewTotalHours,
    savedHours,
    manualCalendarMonths,
    reviewCalendarMonths,
    savedCalendarMonths,
    savedCostRub,
  };
}

export type PackageOperationKind = "recurring" | "one_time";

export type PackageSavingsRow = {
  id: string;
  package: string;
  process: string;
  before: string;
  after: string;
  savings: string;
  operationKind: PackageOperationKind;
  highlight?: boolean;
};

export const PACKAGE_SAVINGS_TABLE: PackageSavingsRow[] = [
  {
    id: "erp-plan",
    package: "1. ERP и MES",
    process: "Составление месячного плана",
    before: "5 раб. дней",
    after: "2 часа",
    savings: "около 4,75 раб. дня на план",
    operationKind: "recurring",
  },
  {
    id: "erp-lead",
    package: "1. ERP и MES",
    process: "Срок выполнения заказа",
    before: "30 дней",
    after: "27 дней",
    savings: "3 дня, −10%",
    operationKind: "recurring",
  },
  {
    id: "goz-price",
    package: "2. Гособоронзаказ",
    process: "Обоснование цены контракта",
    before: "20 раб. дней",
    after: "5 раб. дней",
    savings:
      "15 раб. дней × 12 контрактов = 180 раб. дней (≈1 440 ч) в год",
    operationKind: "recurring",
  },
  {
    id: "plm-fill",
    package: "3. PLM / импортозамещение",
    process:
      "Наполнение системы (разово): 30 000 карт, 20 технологов",
    before: "22 месяца",
    after: "3 месяца",
    savings: "≈19 месяцев календаря; 52 500 ч технологов",
    operationKind: "one_time",
  },
  {
    id: "capp-one",
    package: "4. САПР ТП",
    process: "Перенос одной карты",
    before: "2 часа",
    after: "15 минут",
    savings:
      "1 ч 45 мин на карту; на архив те же 52 500 ч, что в кейсе 3 — не суммировать дважды",
    operationKind: "one_time",
  },
  {
    id: "cad-sketch",
    package: "5. САПР (чертежи)",
    process: "Перерисовка одного эскиза",
    before: "3 часа",
    after: "45 минут",
    savings: "2 ч 15 мин × 6 000 эскизов = 13 500 ч",
    operationKind: "recurring",
  },
  {
    id: "cam-prep",
    package: "6. CAM / ЧПУ",
    process: "Подготовка одной программы",
    before: "4 часа",
    after: "1 час",
    savings: "3 ч × 2 000 программ = 6 000 ч программистов в год",
    operationKind: "recurring",
    highlight: true,
  },
  {
    id: "cam-idle",
    package: "6. CAM / ЧПУ",
    process: "Простой станков в ожидании программы",
    before: "—",
    after: "—",
    savings: "+8 000 машино-часов в год (5% фонда 40 станков)",
    operationKind: "recurring",
    highlight: true,
  },
];