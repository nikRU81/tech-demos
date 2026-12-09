import type { AgentFacts, AnalogMatch, DraftRoute, TechnologistQuery } from "@/features/fund/types";

const PART_TYPE_RU: Record<string, string> = {
  flange: "фланца",
  bushing: "втулки",
  shaft: "вала",
  cover: "крышки",
};

function extractNumbers(text: string): Set<string> {
  const nums = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return new Set(nums.map((n) => n.replace(",", ".")));
}

export function explanationGuardOk(llmText: string, facts: AgentFacts): boolean {
  const factsJson = JSON.stringify(facts);
  const fromFacts = extractNumbers(factsJson);
  const fromLlm = extractNumbers(llmText);
  for (const n of fromLlm) {
    if (!fromFacts.has(n)) return false;
  }
  return llmText.includes(facts.draft.baseDesignation);
}

function analogContextLines(
  query: TechnologistQuery,
  analog: AnalogMatch,
): { materialLine: string; diamLine: string } {
  const materialLine = query.material
    ? `материал ${query.material}`
    : "размеры по запросу";
  const diamLine =
    query.outerDiameterMm != null &&
    analog.part.features.outerDiameterMm != null
      ? `наружный диаметр ${analog.part.features.outerDiameterMm} мм против ${query.outerDiameterMm} мм`
      : "габариты отличаются от аналога";
  return { materialLine, diamLine };
}

export function buildExplanationTemplate(
  query: TechnologistQuery,
  analogsFound: AnalogMatch[],
  selectedBase: AnalogMatch,
  draft: DraftRoute,
  fundSize: number,
): string {
  const typeRu = query.partType
    ? (PART_TYPE_RU[query.partType] ?? "детали")
    : "детали";
  const count = analogsFound.length;
  const best = analogsFound[0];
  const needsCount = draft.needsInput.length;
  const { materialLine, diamLine } = analogContextLines(query, selectedBase);

  const routeDetails =
    "штучное время токарных операций скорректировано по соотношению размеров, оснастка и оборудование сохранены";

  let routeLead: string;
  if (!best || selectedBase.part.fundId === best.part.fundId) {
    const simPct = Math.round(selectedBase.score * 100);
    routeLead =
      `Маршрут построен по лучшему аналогу — ${selectedBase.part.designation} ` +
      `(сходство ${simPct}%): ${materialLine}, ${diamLine}.`;
  } else {
    const bestPct = Math.round(best.score * 100);
    const basePct = Math.round(selectedBase.score * 100);
    routeLead =
      `Лучший по сходству аналог — ${best.part.designation} (${bestPct}%). ` +
      `Маршрут построен по основе ${selectedBase.part.designation} (${basePct}%): ` +
      `${materialLine}, ${diamLine}.`;
  }

  return (
    `В фонде найдено ${count} похожих ${typeRu} из ${fundSize} деталей. ` +
    `${routeLead} Черновик маршрута: ${routeDetails}. ` +
    `Требуют ввода технолога: ${needsCount} ${needsFieldLabel(needsCount)}.`
  );
}

function needsFieldLabel(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return "полей";
  if (mod10 === 1) return "поле";
  if (mod10 >= 2 && mod10 <= 4) return "поля";
  return "полей";
}

export function buildAgentFacts(
  query: TechnologistQuery,
  analogs: AnalogMatch[],
  differencesByFundId: AgentFacts["differencesByFundId"],
  draft: DraftRoute,
  fundSize: number,
): AgentFacts {
  return {
    query,
    analogs,
    differencesByFundId,
    draft,
    fundSize,
  };
}