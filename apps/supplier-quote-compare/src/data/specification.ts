import type { Specification } from "@/features/compare/types";

export const DEMO_SPECIFICATION: Specification = {
  id: "spec-mn04-up7",
  title: "Спецификация на материалы и работы по ремонту участка МН-04",
  siteLabel: "Участок УП-7, подготовка к ремонту магистрального участка МН-04 (учебный кейс)",
  lines: [
    {
      id: "L01",
      itemName: "Труба стальная Ø530×8, L=12 м",
      unit: "шт",
      volume: 4,
      referenceUnitPriceRub: 185_000,
    },
    {
      id: "L02",
      itemName: "Отвод стальной 90° Ø530",
      unit: "шт",
      volume: 6,
      referenceUnitPriceRub: 42_000,
    },
    {
      id: "L03",
      itemName: "Фланец стальной DN500 PN16",
      unit: "шт",
      volume: 8,
      referenceUnitPriceRub: 28_500,
    },
    {
      id: "L04",
      itemName: "Крепёж анкерный М20",
      unit: "компл",
      volume: 24,
      referenceUnitPriceRub: 3_200,
    },
    {
      id: "L05",
      itemName: "Изоляция ППУ скорлупа Ø530",
      unit: "м",
      volume: 48,
      referenceUnitPriceRub: 4_200,
    },
    {
      id: "L06",
      itemName: "Грунтовка антикоррозийная двухкомпонентная",
      unit: "кг",
      volume: 120,
      referenceUnitPriceRub: 890,
    },
    {
      id: "L07",
      itemName: "Монтаж узла замены на трассе",
      unit: "чел.-ч",
      volume: 64,
      referenceUnitPriceRub: 1_850,
    },
    {
      id: "L08",
      itemName: "Сварочные работы на трассе",
      unit: "чел.-ч",
      volume: 48,
      referenceUnitPriceRub: 2_100,
    },
    {
      id: "L09",
      itemName: "Организация временного технологического обхода",
      unit: "усл.",
      volume: 1,
      referenceUnitPriceRub: 95_000,
    },
    {
      id: "L10",
      itemName: "Вывоз металлолома с площадки",
      unit: "т",
      volume: 2.5,
      referenceUnitPriceRub: 4_200,
    },
  ],
};

export function specificationBudgetRub(spec: Specification): number {
  return spec.lines.reduce(
    (sum, line) => sum + line.volume * line.referenceUnitPriceRub,
    0,
  );
}