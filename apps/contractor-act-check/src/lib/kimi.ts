import "server-only";
import OpenAI from "openai";
import type { ExtractedAct } from "@/features/reconcile/types";
import { parseExtractedAct } from "@/features/reconcile/parse-extraction";

const DEFAULT_BASE_URL = "https://api.moonshot.ai/v1";
const DEFAULT_MODEL = "kimi-k3.1-pro";

export function isKimiConfigured(): boolean {
  return Boolean(process.env.MOONSHOT_API_KEY?.trim());
}

const EXTRACTION_SCHEMA = `{
  "actId": string,
  "actNumber": string,
  "periodLabel": string,
  "documentDate": string (ISO date),
  "lines": [{
    "lineNo": number,
    "workType": string,
    "unit": string,
    "periodVolume": number,
    "cumulativeVolume": number,
    "unitPriceRub": number,
    "amountRub": number
  }]
}`;

function createClient(): OpenAI {
  const apiKey = process.env.MOONSHOT_API_KEY;
  if (!apiKey) {
    throw new Error("MOONSHOT_API_KEY is not set");
  }

  return new OpenAI({
    apiKey,
    baseURL: process.env.MOONSHOT_BASE_URL?.trim() || DEFAULT_BASE_URL,
  });
}

function parseModelJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const payload = fenced?.[1]?.trim() ?? trimmed;
  try {
    return JSON.parse(payload);
  } catch {
    throw new Error("Kimi вернул не JSON");
  }
}

export async function extractActFromImage(
  imageBase64: string,
  mimeType: string,
  actId: string,
): Promise<ExtractedAct> {
  const client = createClient();
  const model = process.env.KIMI_MODEL?.trim() || DEFAULT_MODEL;
  const dataUrl = `data:${mimeType};base64,${imageBase64}`;

  const completion = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "Ты извлекаешь таблицу акта КС-2. Отвечай только валидным JSON без пояснений.",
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
            text: `Извлеки табличную часть акта выполненных работ КС-2 с изображения. Верни JSON по схеме:\n${EXTRACTION_SCHEMA}\nactId должен быть "${actId}". Суммы в рублях, числа как decimal.`,
          },
        ],
      },
    ],
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) {
    throw new Error("Пустой ответ Kimi");
  }

  return parseExtractedAct(parseModelJson(text));
}