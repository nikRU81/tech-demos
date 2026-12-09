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

export function buildExplanationTemplate(
  query: TechnologistQuery,
  analogs: AnalogMatch[],
  draft: DraftRoute,
  fundSize: number,
): string {
  const typeRu = query.partType ? PART_TYPE_RU[query.partType] ?? "детали" : "детали";
  const count = analogs.length;
  const base = draft.baseDesignation;
  const simPct = Math.round(draft.baseSimilarity * 100);
  const needsCount = draft.needsInput.length;

  const materialLine =
    query.material && analogs[0]
      ? `материал ${query.material}`
      : "размеры по запросу";
  const diamLine =
    query.outerDiameterMm != null && analogs[0]?.part.features.outerDiameterMm != null
      ? `наружный диаметр ${analogs[0].part.features.outerDiameterMm} мм против ${query.outerDiameterMm} мм`
      : "габариты отличаются от аналога";

  return (
    `В фонде найдено ${count} похожих ${typeRu} из ${fundSize} деталей. ` +
    `Лучший аналог — ${base} (сходство ${simPct}%): ${materialLine}, ${diamLine}. ` +
    `Черновик маршрута построен по нему: штучное время токарных операций скорректировано по соотношению размеров, оснастка и оборудование сохранены. ` +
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