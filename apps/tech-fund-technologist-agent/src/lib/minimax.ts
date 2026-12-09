import "server-only";

import OpenAI from "openai";
import { stripModelContent } from "@/features/agent/strip-model-content";
import { parseTechnologistQueryJson } from "@/features/agent/parse-query-response";
import type { AgentFacts, TechnologistQuery } from "@/features/fund/types";
import { explanationGuardOk } from "@/features/agent/explain";

const DEFAULT_MODEL = "MiniMax-M3.1-Flash";
const DEFAULT_BASE_URL = "https://api.minimax.io/v1";

export function isMinimaxConfigured(): boolean {
  return Boolean(process.env.MINIMAX_API_KEY?.trim());
}

function getClient(): OpenAI {
  const apiKey = process.env.MINIMAX_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MINIMAX_API_KEY не задан");
  }
  const baseURL = process.env.MINIMAX_BASE_URL?.trim() || DEFAULT_BASE_URL;
  return new OpenAI({ apiKey, baseURL });
}

async function chatJson(system: string, user: string): Promise<string> {
  const client = getClient();
  const model = process.env.MINIMAX_MODEL?.trim() || DEFAULT_MODEL;
  const completion = await client.chat.completions.create({
    model,
    max_completion_tokens: 16384,
    reasoning_effort: "low",
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const choice = completion.choices[0];
  if (choice?.finish_reason === "length") {
    throw new Error("Ответ модели обрезан (length)");
  }
  const raw = choice?.message?.content;
  if (!raw || typeof raw !== "string") {
    throw new Error("Пустой ответ модели");
  }
  return stripModelContent(raw);
}

const PARSE_PROMPT = `Ты разбираешь запрос технолога на новый техпроцесс.
Верни только JSON:
{
  "rawText": string,
  "partType": "flange"|"bushing"|"shaft"|"cover"|null,
  "designation": string|null,
  "material": string|null,
  "materialGroup": "carbon_steel"|"alloy_steel"|"stainless"|"cast_iron"|"nonferrous"|null,
  "outerDiameterMm": number|null,
  "innerDiameterMm": number|null,
  "lengthMm": number|null,
  "massKg": number|null,
  "tolerance": string|null
}
Используй только явные факты из текста.`;

export async function parseQueryWithModel(
  rawText: string,
): Promise<TechnologistQuery | null> {
  const cleaned = await chatJson(PARSE_PROMPT, rawText);
  const parsed = parseTechnologistQueryJson(cleaned);
  if (!parsed) return null;
  return { ...parsed, rawText };
}

const EXPLAIN_PROMPT = `Ты технолог ОГТ. Перефразируй факты JSON в 2–4 предложения на русском.
Не добавляй чисел и обозначений, которых нет во входном JSON. Упомяни лучший аналог.`;

export async function explainWithModel(facts: AgentFacts): Promise<string | null> {
  const text = await chatJson(EXPLAIN_PROMPT, JSON.stringify(facts));
  if (!explanationGuardOk(text, facts)) return null;
  return text;
}