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
    const started = speakUs(
      engine,
      '  island  ',
      FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
      () => {
        finished += 1
      },
    )
    expect(started).toBe(true)
    expect(cancelled).toBe(1)
    expect(spoken).toEqual(['island'])
    expect(finished).toBe(0)

    expect(speakUs(engine, '   ', FakeUtterance as unknown as typeof SpeechSynthesisUtterance)).toBe(
      false,
    )
    expect(spoken).toEqual(['island'])

    stopSpeech(engine)
    expect(cancelled).toBe(2)
  })
})

describe('play button state', () => {
  // App marks playback as active only when speakUs reports that it started,
  // so blank text must leave the button on "Прослушать (US)".
  test('App sets speaking only when speakUs reports a start', async () => {
    const source = await Bun.file(new URL('../App.tsx', import.meta.url)).text()
    const handler = source.match(/function handleSpeak\(\) \{([\s\S]*?)\n  \}/)
    expect(handler).not.toBeNull()
    const body = handler![1]!
    expect(body).toMatch(/const started = speakUs\(/)
    expect(body).toMatch(/if \(started\) setSpeaking\(true\)/)
    expect(body).not.toMatch(/^\s*setSpeaking\(true\)/m)
  })
})
