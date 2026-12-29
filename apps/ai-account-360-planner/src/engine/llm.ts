export type LLMProvider = {
  enabled: boolean
  name: string
  complete: (prompt: string) => Promise<string>
}

export const offlineLLM: LLMProvider = {
  enabled: false,
  name: "template",
  complete: async () => {
    throw new Error("LLMProvider is off")
  },
}

export function createOpenAICompatibleProvider(options: {
  baseUrl: string
  apiKey: string
  model: string
}): LLMProvider {
  return {
    enabled: true,
    name: options.model,
    complete: async (prompt: string) => {
      const response = await fetch(`${options.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          messages: [{ role: "user", content: prompt }],
        }),
      })
      if (!response.ok) {
        throw new Error(`LLM HTTP ${response.status}`)
      }
      const payload: unknown = await response.json()
      if (
        typeof payload === "object" &&
        payload !== null &&
        "choices" in payload &&
        Array.isArray(payload.choices)
      ) {
        const first = payload.choices[0] as { message?: { content?: string } } | undefined
        const content = first?.message?.content
        if (typeof content === "string") return content
      }
      throw new Error("LLM response missing content")
    },
  }
}
