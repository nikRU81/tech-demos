export type TechCardMeta = {
  id: string;
  label: string;
  partDesignation: string;
  partName: string;
  plant: string;
};

export const BUNDLED_CARDS: TechCardMeta[] = [
  {
    id: "ok-flange-005",
    label: "ОК Фланец — токарная ЧПУ",
    partDesignation: "Фланец Ф-200",
    partName: "Фланец присоединительный",
    plant: "Учебный механический цех",
  },
  {
    id: "ok-flange-010",
    label: "ОК Фланец — сверление/фрезерование",
    partDesignation: "Фланец Ф-200",
    partName: "Фланец присоединительный",
    plant: "Учебный механический цех",
  },
  {
    id: "ok-vtulka-015",
    label: "ОК Втулка — контроль/чистовая",
    partDesignation: "Втулка В-40",
    partName: "Втулка распорная",
    plant: "Учебный механический цех",
  },
];

export function getCardMeta(cardId: string): TechCardMeta | null {
  return BUNDLED_CARDS.find((c) => c.id === cardId) ?? null;
}