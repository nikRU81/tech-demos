export type LLMRequest = {
  system: string
  user: string
}

export interface LLMProvider {
  readonly id: string
  readonly enabled: boolean
  complete(request: LLMRequest): Promise<string>
}

export const disabledLlmProvider: LLMProvider = {
  id: 'template',
  enabled: false,
  async complete() {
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
    async complete(request) {
      const response = await fetch(`${options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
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
