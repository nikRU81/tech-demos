import type { LLMProvider } from "./types"

export const disabledLLM: LLMProvider = {
  id: "template",
  enabled: false,
  complete: async () => {
    throw new Error("LLMProvider выключен")
  },
}

export function createOpenAICompatibleProvider(options: {
  baseUrl: string
  apiKey: string
  model: string
}): LLMProvider {
  return {
    id: "openai-compatible",
    enabled: true,
    complete: async (prompt: string) => {
      const response = await fetch(`${options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "Ты помощник руководителя продаж. Пиши по-русски. Используй только факты из запроса. Не выдумывай сделки.",
            },
            { role: "user", content: prompt },
          ],
        }),
      })
      if (!response.ok) {
        throw new Error(`LLM HTTP ${response.status}`)
      }
      const payload = (await response.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      return payload.choices?.[0]?.message?.content ?? ""
    },
  }
}

export async function phraseWithFallback(
  provider: LLMProvider,
  prompt: string,
  fallback: string,
): Promise<{ text: string; source: "llm" | "template" }> {
  if (!provider.enabled) return { text: fallback, source: "template" }
  try {
    const text = (await provider.complete(prompt)).trim()
    if (!text) return { text: fallback, source: "template" }
    return { text, source: "llm" }
  } catch {
    return { text: fallback, source: "template" }
  }
}
