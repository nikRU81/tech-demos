import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PcmPlayer } from "./audio/player.ts";
import { PRESETS } from "./data/presets.ts";
import { stftSpectrogram, type Spectrogram } from "./engine/dsp.ts";
import {
  DEFAULT_SEED,
  ENGINE_BYTES,
  ENGINE_LABEL,
  SMALL_LABEL,
  synthesize,
  type SynthesisResult,
} from "./engine/kantiRunner.ts";
import { allBudgets, formatBytes, type FitVerdict } from "./engine/mcuBudget.ts";
import { normalizeEnglish, type NormToken } from "./engine/normalizer.ts";
import { SpectrogramCanvas } from "./ui/SpectrogramCanvas.tsx";
import { WaveformCanvas } from "./ui/WaveformCanvas.tsx";

type LabPhase = "idle" | "synthesizing" | "ready" | "playing" | "error";
type NormMode = "lab" | "passthrough";

const SEEDS = [
  { id: "default", label: "0x5EED1234", value: DEFAULT_SEED },
  { id: "alt", label: "0xA11CE001", value: 0xa11ce001 },
  { id: "third", label: "0xC0FFEE42", value: 0xc0ffee42 },
];

function fitLabel(verdict: FitVerdict): string {
  switch (verdict) {
    case "fits":
      return "влезает";
    case "tight":
      return "впритык";
    case "no-fit":
      return "не влезает";
    case "unknown":
      return "нет данных";
    default: {
      const exhaustive: never = verdict;
      return exhaustive;
    }
  }
}

function tokenClass(token: NormToken): string {
  if (token.kind === "plain") return "";
  return "rounded bg-amber-400/20 px-0.5 text-amber-200";
}

function downloadWav(result: SynthesisResult, name: string) {
  const blob = new Blob([result.wav.slice()], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [source, setSource] = useState(PRESETS[4]!.text);
  const [normMode, setNormMode] = useState<NormMode>("lab");
  const [normalizedDraft, setNormalizedDraft] = useState("");
  const [draftDirty, setDraftDirty] = useState(false);
  const [seedA, setSeedA] = useState(DEFAULT_SEED);
  const [seedB, setSeedB] = useState(0xa11ce001);
  const [phase, setPhase] = useState<LabPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [resultA, setResultA] = useState<SynthesisResult | null>(null);
  const [resultB, setResultB] = useState<SynthesisResult | null>(null);
  const [active, setActive] = useState<"A" | "B">("A");
  const [progress, setProgress] = useState(0);
  const playerRef = useRef<PcmPlayer | null>(null);

  const norm = useMemo(() => normalizeEnglish(source), [source]);
  const spokenText =
    normMode === "lab"
      ? (draftDirty ? normalizedDraft : norm.normalized)
      : source;
  const normalizedValue =
    normMode === "lab" ? (draftDirty ? normalizedDraft : norm.normalized) : source;

  useEffect(() => {
    const player = new PcmPlayer();
    player.onPlayhead((index, done) => {
      const current = active === "A" ? resultA : resultB;
      const total = current?.pcm.length ?? 1;
      setProgress(Math.min(1, index / total));
      if (done) setPhase("ready");
    });
    playerRef.current = player;
    return () => player.stop();
  }, [active, resultA, resultB]);

  const current = active === "A" ? resultA : resultB;
  const spectrogram: Spectrogram | null = useMemo(() => {
    if (!current) return null;
    return stftSpectrogram(current.samples);
  }, [current]);

  async function runSlot(slot: "A" | "B") {
    setError(null);
    setPhase("synthesizing");
    try {
      const seed = slot === "A" ? seedA : seedB;
      const result = await synthesize(spokenText, seed);
      if (slot === "A") setResultA(result);
      else setResultB(result);
      setActive(slot);
      setProgress(0);
      setPhase("ready");
      return result;
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Синтез не удался.");
      return null;
    }
  }

  async function synthesizeAndPlay() {
    const result = await runSlot("A");
    if (!result) return;
    setPhase("playing");
    await playerRef.current?.play(result.samples);
  }

  async function playSlot(slot: "A" | "B") {
    const existing = slot === "A" ? resultA : resultB;
    const result = existing ?? (await runSlot(slot));
    if (!result) return;
    setActive(slot);
    setPhase("playing");
    await playerRef.current?.play(result.samples);
  }

  const budgets = allBudgets();

  return (
    <div className="min-h-screen bg-[#071018] text-slate-100">
      <header className="border-b border-teal-900/50 bg-[#0b1722] px-5 py-4">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs tracking-[0.22em] text-teal-300/80">
              KANTI TINY · 24 kHz · C99 / WASM
            </p>
            <h1 className="text-2xl font-semibold text-teal-50">
              Лаборатория голоса Kanti Tiny
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-teal-500/15 text-teal-200">офлайн готов</Badge>
            <Badge variant="outline">{ENGINE_LABEL}</Badge>
            <Badge variant="outline">{ENGINE_BYTES} байт</Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)]">
        <Card className="border-teal-900/40 bg-[#0d1b27] text-slate-100">
          <CardHeader>
            <CardTitle>Ввод и нормализация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSource(preset.text);
                    setDraftDirty(false);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <div className="space-y-1">
              <Label htmlFor="source">Английская фраза</Label>
              <Textarea
                id="source"
                data-testid="source-input"
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setDraftDirty(false);
                }}
                className="min-h-24 bg-[#071018]"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Режим нормализации</Label>
                <Select
                  value={normMode}
                  onValueChange={(value) => setNormMode(value as NormMode)}
                >
                  <SelectTrigger className="w-full bg-[#071018]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lab">Лабораторный нормализатор</SelectItem>
                    <SelectItem value="passthrough">Как есть, правила Kanti</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Сид A</Label>
                <Select
                  value={String(seedA)}
                  onValueChange={(value) => setSeedA(Number(value))}
                >
                  <SelectTrigger className="w-full bg-[#071018]" data-testid="seed-a">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEEDS.map((seed) => (
                      <SelectItem key={seed.id} value={String(seed.value)}>
                        {seed.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="normalized">Нормализованный текст</Label>
              <div
                className="rounded-lg border border-teal-900/50 bg-[#071018] p-2 text-sm leading-6"
                data-testid="norm-preview"
              >
                {norm.tokens.map((token, index) => (
                  <span key={`${token.start}-${index}`} className={tokenClass(token)}>
                    {token.source}
                  </span>
                ))}
              </div>
              <Textarea
                id="normalized"
                data-testid="normalized-input"
                value={normalizedValue}
                onChange={(event) => {
                  setNormalizedDraft(event.target.value);
                  setDraftDirty(true);
                }}
                className="min-h-20 bg-[#071018]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                data-testid="synthesize"
                onClick={() => void synthesizeAndPlay()}
                disabled={phase === "synthesizing"}
              >
                Синтезировать и слушать
              </Button>
              <Button
                variant="outline"
                data-testid="download-wav"
                disabled={!resultA}
                onClick={() => resultA && downloadWav(resultA, "kanti-tiny-a.wav")}
              >
                Скачать WAV
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  playerRef.current?.stop();
                  setPhase(resultA ? "ready" : "idle");
                }}
              >
                Стоп
              </Button>
            </div>
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-teal-900/40 bg-[#0d1b27] text-slate-100">
            <CardHeader>
              <CardTitle>Осциллограмма и STFT 24 кГц</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <WaveformCanvas peaks={spectrogram?.peaks ?? null} progress={progress} />
              <SpectrogramCanvas spectrogram={spectrogram} progress={progress} />
            </CardContent>
          </Card>

          <Card className="border-teal-900/40 bg-[#0d1b27] text-slate-100">
            <CardHeader>
              <CardTitle>Голос и телеметрия</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3" data-testid="telemetry">
                <div>
                  <dt className="text-slate-400">Задержка</dt>
                  <dd className="font-mono" data-testid="latency">
                    {current ? `${current.synthMs.toFixed(1)} мс` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Длина</dt>
                  <dd className="font-mono" data-testid="duration">
                    {current ? `${current.durationSec.toFixed(3)} с` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">RTF</dt>
                  <dd className="font-mono" data-testid="rtf">
                    {current ? current.rtf.toFixed(3) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Движок</dt>
                  <dd className="font-mono">{ENGINE_LABEL}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">FNV-1a</dt>
                  <dd className="font-mono" data-testid="checksum">
                    {current ? current.checksum : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Отсчёты</dt>
                  <dd className="font-mono">{current ? current.pcm.length : "—"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        <Card className="border-teal-900/40 bg-[#0d1b27] text-slate-100 lg:col-span-2">
          <CardHeader>
            <CardTitle>Сравнение A/B и бюджет MCU</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="text-sm text-slate-300">
                Kanti Small {SMALL_LABEL} в открытых весах нет: в репозитории и на
                Hugging Face `kantiml/` опубликован только Tiny. Ниже сравнение
                Tiny по сидам и нормализации. Спецификация Small показана как
                справка, без синтезированного звука.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-teal-900/50 p-3">
                  <p className="mb-2 font-medium">Слот A · Tiny</p>
                  <p className="font-mono text-xs text-slate-400">сид {seedA}</p>
                  <p className="font-mono text-sm">
                    {resultA ? `${resultA.checksum} · ${resultA.durationSec.toFixed(2)} с` : "нет синтеза"}
                  </p>
                  <Button className="mt-2" size="sm" onClick={() => void playSlot("A")}>
                    Слушать A
                  </Button>
                </div>
                <div className="rounded-lg border border-teal-900/50 p-3">
                  <p className="mb-2 font-medium">Слот B · Tiny</p>
                  <Label className="text-xs">Сид B</Label>
                  <Input
                    className="mt-1 bg-[#071018] font-mono"
                    value={`0x${seedB.toString(16).toUpperCase()}`}
                    onChange={(event) => {
                      const raw = event.target.value.trim().replace(/^0x/i, "");
                      const parsed = Number.parseInt(raw, 16);
                      if (Number.isFinite(parsed)) setSeedB(parsed >>> 0);
                    }}
                  />
                  <p className="mt-2 font-mono text-sm">
                    {resultB ? `${resultB.checksum} · ${resultB.durationSec.toFixed(2)} с` : "нет синтеза"}
                  </p>
                  <Button className="mt-2" size="sm" variant="outline" onClick={() => void playSlot("B")}>
                    Слушать B
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-amber-700/40 bg-amber-950/20 p-3 text-sm">
                <p className="font-medium text-amber-200">Kanti Small · справка</p>
                <p>Размер 5.4 MB (5 678 184 байт), 24 кГц, ESP32-S3 с 8 MB PSRAM.</p>
                <p>Открытые веса: ещё не опубликованы. Аудио Small здесь не воспроизводится.</p>
              </div>
            </div>
            <div className="space-y-3">
              {budgets.map((budget) => (
                <div key={budget.board.id} className="rounded-lg border border-teal-900/50 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-medium">
                      {budget.board.name} · {budget.board.core} {budget.board.clockMhz} MHz
                    </p>
                    <Badge variant="outline">{fitLabel(budget.tiny.sramFit)}</Badge>
                  </div>
                  <p className="text-xs text-slate-400">{budget.board.notes}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p>Flash Tiny {formatBytes(budget.tiny.flashUsed)}</p>
                      <div className="mt-1 h-2 rounded bg-slate-800">
                        <div
                          className="h-2 rounded bg-teal-400"
                          style={{
                            width: `${Math.min(100, (budget.tiny.flashUsed / budget.board.flashBytes) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <p>
                        SRAM Tiny{" "}
                        {budget.tiny.sramUsed === null
                          ? "—"
                          : formatBytes(budget.tiny.sramUsed)}
                      </p>
                      <div className="mt-1 h-2 rounded bg-slate-800">
                        <div
                          className="h-2 rounded bg-amber-400"
                          style={{
                            width: `${Math.min(100, ((budget.tiny.sramUsed ?? 0) / budget.board.sramBytes) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 font-mono text-xs">
                    RTF Tiny:{" "}
                    {budget.tiny.rtf === null
                      ? "нет измерения"
                      : `${budget.tiny.rtf.toFixed(1)} (${budget.tiny.rtfKind === "measured" ? "измерено" : "оценка"})`}
                    {" · "}
                    Small flash: {fitLabel(budget.small.flashFit)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
