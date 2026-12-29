export interface LlmMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface LlmProvider {
  id: string
  complete(messages: LlmMessage[]): Promise<string>
}

export interface LlmConfig {
  enabled: boolean
  baseUrl: string
  model: string
}

export const LLM_DEFAULT: LlmConfig = {
  enabled: false,
  baseUrl: '',
  model: '',
}

export function createOpenAiCompatibleProvider(
  config: LlmConfig,
  apiKey: string,
): LlmProvider | null {
  if (!config.enabled || !config.baseUrl || !apiKey) return null
  return {
    id: config.model || 'openai-compatible',
    async complete(messages) {
      const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: config.model, messages }),
      })
      if (!response.ok) {
        throw new Error(`языковая модель ответила кодом ${response.status}`)
      }
      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      return payload.choices?.[0]?.message?.content ?? ''
    },
  }
}
