export type SpeechEngine = {
  speak: (utterance: SpeechSynthesisUtterance) => void
  cancel: () => void
  getVoices: () => SpeechSynthesisVoice[]
}

export function getSpeechEngine(
  synth: SpeechSynthesis | undefined = globalThis.speechSynthesis,
): SpeechEngine | null {
  if (!synth || typeof synth.speak !== 'function' || typeof synth.cancel !== 'function') {
    return null
  }
  return synth
}

export function isSpeechSupported(engine: SpeechEngine | null): boolean {
  return engine !== null
}

export function pickUsVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((voice) => voice.lang === 'en-US') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('en-us')) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
  )
}

export function buildUsUtterance(
  text: string,
  voices: readonly SpeechSynthesisVoice[],
  Utterance: typeof SpeechSynthesisUtterance = SpeechSynthesisUtterance,
): SpeechSynthesisUtterance {
  const utterance = new Utterance(text)
  utterance.lang = 'en-US'
  const voice = pickUsVoice(voices)
  if (voice) utterance.voice = voice
  return utterance
}

export function speakUs(
  engine: SpeechEngine,
  text: string,
  Utterance: typeof SpeechSynthesisUtterance = SpeechSynthesisUtterance,
  onDone?: () => void,
): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  engine.cancel()
  const utterance = buildUsUtterance(trimmed, engine.getVoices(), Utterance)
  if (onDone) {
    utterance.onend = onDone
    utterance.onerror = onDone
  }
  engine.speak(utterance)
  return true
}

export function stopSpeech(engine: SpeechEngine): void {
  engine.cancel()
}
