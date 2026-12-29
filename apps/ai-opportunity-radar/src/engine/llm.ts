export interface LLMProvider {
  readonly id: string
  readonly enabled: boolean
  complete: (prompt: string) => Promise<string>
}

export const disabledLlm: LLMProvider = {
  id: 'template',
  enabled: false,
  complete: async () => {
    throw new Error('LLM provider is disabled')
  },
}

export function createOpenAICompatibleProvider(options: {
  baseUrl: string
  apiKey: string
  model: string
}): LLMProvider {
  return {
    id: 'openai-compatible',
    enabled: true,
    complete: async (prompt: string) => {
      const response = await fetch(`${options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
        }),
      })
      if (!response.ok) {
        throw new Error(`LLM HTTP ${response.status}`)
      }
      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      return payload.choices?.[0]?.message?.content ?? ''
    },
  }
}
