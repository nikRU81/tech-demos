import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  clampFontSize,
  clampHelp,
  DEFAULT_FONT_SIZE,
  DEFAULT_HELP,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  HELP_PRESETS,
  SAY_SANS_FAMILY,
  saySansTextStyle,
} from '@/studio/font'
import { defaultStudioText, PRESET_PACKS, type PresetId } from '@/studio/presets'
import { getSpeechEngine, isSpeechSupported, speakUs, stopSpeech } from '@/studio/speech'

function sliderValue(value: number[]): number {
  return value[0] ?? 0
}

export default function App() {
  const [text, setText] = useState(defaultStudioText)
  const [help, setHelp] = useState(DEFAULT_HELP)
  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE)
  const [compare, setCompare] = useState(false)
  const [activePreset, setActivePreset] = useState<PresetId | null>('paragraph')
  const [fontReady, setFontReady] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const speechEngine = useMemo(() => getSpeechEngine(), [])
  const speechOk = isSpeechSupported(speechEngine)

  useEffect(() => {
    let cancelled = false
    document.fonts
      .load(`36px "${SAY_SANS_FAMILY}"`)
      .then(() => {
        if (!cancelled) setFontReady(document.fonts.check(`36px "${SAY_SANS_FAMILY}"`))
      })
      .catch(() => {
        if (!cancelled) setFontReady(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!speechEngine) return
    const handleVoices = () => {
      speechEngine.getVoices()
    }
    handleVoices()
    window.speechSynthesis.addEventListener('voiceschanged', handleVoices)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', handleVoices)
      stopSpeech(speechEngine)
    }
  }, [speechEngine])

  const paneSize = compare ? Math.min(fontSize, 30) : fontSize
  const hintedStyle = saySansTextStyle(help, paneSize)
  const plainStyle = saySansTextStyle(0, paneSize)

  function applyPreset(id: PresetId) {
    const pack = PRESET_PACKS.find((item) => item.id === id)
    if (!pack) return
    setActivePreset(id)
    setText(pack.text)
  }

  function handleSpeak() {
    if (!speechEngine) return
    const started = speakUs(speechEngine, text, SpeechSynthesisUtterance, () => setSpeaking(false))
    if (started) setSpeaking(true)
  }

  function handleStop() {
    if (!speechEngine) return
    stopSpeech(speechEngine)
    setSpeaking(false)
  }

  return (
    <div className="min-h-svh bg-[#f7f4ee] text-[#1c1915]">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
        <header className="flex flex-col gap-3 border-b border-[#e4ddd0] pb-5">
          <p className="text-xs tracking-[0.18em] text-[#8a8175] uppercase">Say Sans</p>
          <h1 className="font-heading text-3xl font-medium tracking-tight sm:text-4xl">
            Студия произношения
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-[#5f584e]">
            Печатайте английский текст. Красные знаки над буквами показывают звук, серые буквы
            молчат, жирный слог несёт ударение. Ползунок HELP убирает очевидные подсказки и не
            сдвигает буквы.
          </p>
        </header>

        <Card className="bg-[#fffdf8] ring-[#e4ddd0]">
          <CardHeader>
            <CardTitle>Как читать подсказки</CardTitle>
            <CardDescription>
              Около 69 000 правил OpenType в одном файле шрифта на 492 КБ. Без ИИ и без сети.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <li className="text-[#c23b0a]">красный = звук</li>
              <li className="text-[#76726c]">серый = немая буква</li>
              <li className="font-bold text-[#1c1915]">жирный = ударение</li>
            </ul>
            <p
              className="say-sample text-[#1c1915]"
              data-testid="legend-sample"
              style={saySansTextStyle(100, 28)}
            >
              Though the island is quiet.
            </p>
          </CardContent>
        </Card>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-[#5f584e]">Готовые наборы</h2>
          <div className="flex flex-wrap gap-2">
            {PRESET_PACKS.map((pack) => (
              <Button
                key={pack.id}
                type="button"
                variant={activePreset === pack.id ? 'default' : 'outline'}
                data-testid={`preset-${pack.id}`}
                onClick={() => applyPreset(pack.id)}
              >
                {pack.title}
              </Button>
            ))}
          </div>
        </section>

        <Card className="bg-[#fffdf8] ring-[#e4ddd0]">
          <CardContent className="flex flex-col gap-5 pt-1">
            <div className="grid gap-5 md:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className="flex items-center justify-between text-sm">
                  <span>Подсказки HELP</span>
                  <span data-testid="help-value" className="tabular-nums text-[#5f584e]">
                    {help}
                  </span>
                </span>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={[help]}
                  data-testid="help-slider"
                  aria-label="Подсказки HELP"
                  onValueChange={(value) => setHelp(clampHelp(sliderValue(value)))}
                />
                <div className="flex flex-wrap gap-2">
                  {HELP_PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={help === preset ? 'default' : 'outline'}
                      data-testid={`help-${preset}`}
                      onClick={() => setHelp(preset)}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </label>

              <label className="flex flex-col gap-2">
                <span className="flex items-center justify-between text-sm">
                  <span>Размер шрифта</span>
                  <span data-testid="size-value" className="tabular-nums text-[#5f584e]">
                    {fontSize}px
                  </span>
                </span>
                <Slider
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  step={1}
                  value={[fontSize]}
                  data-testid="size-slider"
                  aria-label="Размер шрифта"
                  onValueChange={(value) => setFontSize(clampFontSize(sliderValue(value)))}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={compare}
                  data-testid="compare-toggle"
                  onCheckedChange={setCompare}
                />
                Показать рядом без подсказок
              </label>
              {speechOk ? (
                speaking ? (
                  <Button type="button" variant="outline" data-testid="speech-stop" onClick={handleStop}>
                    Стоп
                  </Button>
                ) : (
                  <Button type="button" data-testid="speech-play" onClick={handleSpeak}>
                    Прослушать (US)
                  </Button>
                )
              ) : null}
              <span className="text-xs text-[#8a8175]" data-testid="font-status">
                {fontReady ? 'Шрифт Say Sans загружен' : 'Загрузка шрифта Say Sans'}
              </span>
            </div>
          </CardContent>
        </Card>

        <section className={compare ? 'grid gap-4 xl:grid-cols-2' : 'grid gap-4'}>
          {compare ? (
            <Card className="bg-[#fffdf8] ring-[#e4ddd0]">
              <CardHeader>
                <CardTitle>Без подсказок</CardTitle>
                <CardDescription>Тот же текст при HELP 0.</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className="say-pane whitespace-pre-wrap"
                  data-testid="compare-plain"
                  style={plainStyle}
                >
                  {text || ' '}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card className="bg-[#fffdf8] ring-[#e4ddd0]">
            <CardHeader>
              <CardTitle>Текст в Say Sans</CardTitle>
              <CardDescription>Подсказки рисует сам шрифт, пока вы печатаете.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={text}
                data-testid="studio-input"
                spellCheck={false}
                aria-label="Английский текст"
                placeholder="Type or paste English text"
                className="say-pane min-h-[280px] resize-y border-[#e4ddd0] bg-transparent px-0 py-1 shadow-none md:text-[length:inherit]"
                style={hintedStyle}
                onChange={(event) => {
                  setActivePreset(null)
                  setText(event.target.value)
                }}
              />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
