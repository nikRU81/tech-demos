import "server-only";
import OpenAI from "openai";
import type { ExtractedQuote } from "@/features/compare/types";
import { parseExtractedQuote } from "@/features/compare/parse-extraction";

const DEFAULT_BASE_URL =
  "https://tinker.thinkingmachines.dev/services/tinker-prod/oai/api/v1";
const DEFAULT_MODEL = "thinkingmachines/Inkling-2-Mini:peft:65536:free";

export function isTinkerConfigured(): boolean {
  return Boolean(process.env.TINKER_API_KEY?.trim());
}

const EXTRACTION_SCHEMA = `{
  "quoteId": string,
  "supplierName": string,
  "quoteNumber": string,
  "quoteDate": string (ISO date),
  "validUntil": string (ISO date),
  "lines": [{
    "lineNo": number,
    "itemName": string,
    "unit": string,
    "volume": number,
    "unitPriceRub": number,
    "amountRub": number
  }]
}`;

function createClient(): OpenAI {
  const apiKey = process.env.TINKER_API_KEY;
  if (!apiKey) {
    throw new Error("TINKER_API_KEY is not set");
  }

  return new OpenAI({
    apiKey,
    baseURL: process.env.TINKER_BASE_URL?.trim() || DEFAULT_BASE_URL,
  });
}

function parseModelJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const payload = fenced?.[1]?.trim() ?? trimmed;
  try {
    return JSON.parse(payload);
  } catch {
    throw new Error("Inkling вернул не JSON");
  }
}

export async function extractQuoteFromImage(
  imageBase64: string,
  mimeType: string,
  quoteId: string,
): Promise<ExtractedQuote> {
  const client = createClient();
  const model = process.env.INKLING_MODEL?.trim() || DEFAULT_MODEL;
  const dataUrl = `data:${mimeType};base64,${imageBase64}`;

  const completion = await client.chat.completions.create({
    model,
    max_completion_tokens: 4096,
    reasoning_effort: "low",
    messages: [
      {
        role: "system",
        content:
          "Ты извлекаешь табличную часть коммерческого предложения поставщика. Отвечай только валидным JSON без пояснений.",
      },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: dataUrl },
          },
          {
            type: "text",
            text: `Извлеки позиции коммерческого предложения (КП) с изображения. Верни JSON по схеме:\n${EXTRACTION_SCHEMA}\nquoteId должен быть "${quoteId}". Суммы в рублях, числа как decimal.`,
          },
        ],
      },
    ],
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) {
    throw new Error("Пустой ответ Inkling (проверьте max_completion_tokens)");
  }

  return parseExtractedQuote(parseModelJson(text));
}