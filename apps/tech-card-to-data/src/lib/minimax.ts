import "server-only";

import OpenAI from "openai";
import { parseTechCardExtraction } from "@/features/techcard/parse-extraction";
import type { TechCardExtraction } from "@/features/techcard/types";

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

function stripThinkingAndFences(content: string): string {
  let text = content;
  const thinkingMatch = text.match(
    /^<think>[\s\S]*?<\/redacted_thinking>\s*/i,
  );
  if (thinkingMatch) {
    text = text.slice(thinkingMatch[0].length);
  }
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }
  return text.trim();
}

const EXTRACTION_PROMPT = `Ты извлекаешь данные из скана операционной карты мехобработки.
Верни только валидный JSON без пояснений, со схемой:
{
  "cardId": string,
  "documentTitle": string,
  "part": { "name": { "value", "confidence" }, "designation": { "value", "confidence" }, "material": { "value", "confidence" } },
  "declaredTotalTimeMin": { "value", "confidence" } | null,
  "operations": [{
    "opNo": string,
    "name": { "value", "confidence" },
    "equipment": { "value", "confidence" } | null,
    "tooling": [{ "value", "confidence" }],
    "materials": [{ "name": { "value", "confidence" }, "qty": { "value", "confidence" }, "unit": { "value", "confidence" } }],
    "transitions": [{ "no": number, "text": { "value", "confidence" }, "timeMin": { "value", "confidence" } | null, "rawUnit"?: string }],
    "setupTimeMin": { "value", "confidence" } | null,
    "pieceTimeMin": { "value", "confidence" } | null
  }]
}
Для нечитаемых полей используй null и низкий confidence. cardId должен совпадать с запрошенным.`;

export async function extractTechCardFromImage(
  cardId: string,
  imageBase64: string,
  mimeType: string,
): Promise<TechCardExtraction> {
  const client = getClient();
  const model = process.env.MINIMAX_MODEL?.trim() || DEFAULT_MODEL;
  const dataUrl = `data:${mimeType};base64,${imageBase64}`;

  const completion = await client.chat.completions.create({
    model,
    max_completion_tokens: 16384,
    reasoning_effort: "low",
    messages: [
      { role: "system", content: EXTRACTION_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: `cardId: ${cardId}. Извлеки техкарту в JSON.` },
          {
            type: "image_url",
            image_url: { url: dataUrl, detail: "high" },
          },
        ],
      },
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

  const cleaned = stripThinkingAndFences(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Ответ модели не является валидным JSON");
  }

  const extraction = parseTechCardExtraction(parsed);
  if (extraction.cardId !== cardId) {
    extraction.cardId = cardId;
  }
  return extraction;
}