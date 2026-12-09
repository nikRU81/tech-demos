import { NextResponse } from "next/server";
import {
  buildAgentFacts,
  buildExplanationTemplate,
} from "@/features/agent/explain";
import {
  mergeParsedQuery,
  parseQueryRegex,
} from "@/features/agent/parse-query";
import { computeDifferences } from "@/features/fund/differences";
import { findAnalogs } from "@/features/fund/analog-search";
import { fundStats, loadFund } from "@/features/fund/load-fund";
import { adaptRoute } from "@/features/route/adapt-route";
import {
  explainWithModel,
  isMinimaxConfigured,
  parseQueryWithModel,
} from "@/lib/minimax";

export async function POST(request: Request) {
  let body: { text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Неверное тело запроса" }, { status: 400 });
  }
  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json({ error: "Пустой запрос" }, { status: 400 });
  }

  const regexQuery = parseQueryRegex(text);
  let parseSource: "model" | "regex" = "regex";
  let warning: string | undefined;

  let query = regexQuery;
  if (isMinimaxConfigured()) {
    try {
      const modelQuery = await parseQueryWithModel(text);
      if (modelQuery) {
        query = mergeParsedQuery(regexQuery, modelQuery);
        parseSource = "model";
      }
    } catch {
      warning = "Не удалось разобрать запрос моделью, использован разбор по правилам";
    }
  }

  if (!query.partType) {
    return NextResponse.json({
      query,
      analogs: [],
      differencesByFundId: {},
      draft: null,
      explanation:
        "Уточните тип детали: фланец, втулка, вал или крышка?",
      demoMode: !isMinimaxConfigured(),
      sources: { parse: parseSource, explanation: "template" as const },
      warning,
    });
  }

  const fund = loadFund();
  const stats = fundStats(fund);
  const analogs = findAnalogs(query, fund, 3);
  const differencesByFundId: Record<string, ReturnType<typeof computeDifferences>> =
    {};
  for (const a of analogs) {
    differencesByFundId[a.part.fundId] = computeDifferences(query, a.part);
  }

  const draft =
    analogs.length > 0 ? adaptRoute(query, analogs[0]) : null;

  const facts =
    draft &&
    buildAgentFacts(query, analogs, differencesByFundId, draft, stats.total);

  let explanation = draft
  ? buildExplanationTemplate(query, analogs, analogs[0], draft, stats.total)
    : `В фонде нет деталей типа «${query.partType}» для этого запроса.`;
  let explanationSource: "model" | "template" = "template";

  if (facts && isMinimaxConfigured()) {
    try {
      const llm = await explainWithModel(facts);
      if (llm) {
        explanation = llm;
        explanationSource = "model";
      }
    } catch {
      if (!warning) {
        warning = "Модель не ответила, использован шаблонное объяснение";
      }
    }
  }

  return NextResponse.json({
    query,
    analogs: analogs.map((a) => ({
      ...a,
      score: a.score,
    })),
    differencesByFundId,
    draft,
    explanation,
    demoMode: !isMinimaxConfigured(),
    fundStats: stats,
    sources: { parse: parseSource, explanation: explanationSource },
    warning,
  });
}