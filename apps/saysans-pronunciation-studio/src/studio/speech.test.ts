import { describe, expect, test } from 'bun:test'
import {
  buildUsUtterance,
  getSpeechEngine,
  isSpeechSupported,
  pickUsVoice,
  speakUs,
  stopSpeech,
  type SpeechEngine,
} from './speech'

function voice(lang: string, name = lang): SpeechSynthesisVoice {
  return {
    lang,
    name,
    default: false,
    localService: true,
    voiceURI: name,
  }
}

class FakeUtterance {
  text: string
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  constructor(text: string) {
    this.text = text
  }
}

describe('speech helpers', () => {
  test('treats a missing engine as unsupported', () => {
    expect(getSpeechEngine(undefined)).toBeNull()
    expect(isSpeechSupported(null)).toBe(false)
  })

  test('prefers an en-US voice, then any English voice', () => {
    expect(pickUsVoice([voice('ru-RU'), voice('en-GB'), voice('en-US')])?.lang).toBe('en-US')
    expect(pickUsVoice([voice('ru-RU'), voice('en-GB')])?.lang).toBe('en-GB')
    expect(pickUsVoice([voice('ru-RU')])).toBeUndefined()
  })

  test('builds an en-US utterance and attaches the chosen voice', () => {
    const utterance = buildUsUtterance(
      'Though through tough',
      [voice('en-US', 'Samantha')],
      FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
    )
    expect(utterance.lang).toBe('en-US')
    expect(utterance.voice?.name).toBe('Samantha')
    expect(utterance.text).toBe('Though through tough')
  })

  test('speak cancels current audio, then speaks trimmed text', () => {
    const spoken: string[] = []
    let cancelled = 0
    const engine: SpeechEngine = {
      speak: (utterance) => {
        spoken.push(utterance.text)
      },
      cancel: () => {
        cancelled += 1
      },
      getVoices: () => [voice('en-US')],
    }

    let finished = 0
    speakUs(
      engine,
      '  island  ',
      FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
      () => {
        finished += 1
      },
    )
    expect(cancelled).toBe(1)
    expect(spoken).toEqual(['island'])
    expect(finished).toBe(0)

    speakUs(engine, '   ', FakeUtterance as unknown as typeof SpeechSynthesisUtterance)
    expect(spoken).toEqual(['island'])

    stopSpeech(engine)
    expect(cancelled).toBe(2)
  })
})
