import { useEffect, useMemo, useRef, useState } from 'react'
import { downloadBlob, downloadDataUrl } from './download.ts'
import { nextPartId, documentForPreset, PRESET_ORDER, PRESET_TITLES } from './engine/presets.ts'
import type { ClayRuntime } from './engine/runtime.ts'
import {
  capturePose,
  deletePose,
  upsertPose,
} from './engine/stopMotionTimeline.ts'
import {
  CLAY_PALETTE,
  FPS_CHOICES,
  LIGHT_NAMES,
  PART_KINDS,
  type ClayPart,
  type LightName,
  type PartKind,
  type PresetId,
  type StopMotionFps,
  type StudioDocument,
  type TextStyle,
} from './engine/types.ts'
import { Viewport } from './ui/Viewport.tsx'

const LIGHT_LABELS: Record<LightName, string> = {
  studio: 'Студия',
  morning: 'Утро',
  golden: 'Золотой час',
  overcast: 'Пасмурно',
  rainy: 'Дождь',
  night: 'Ночь',
}

const KIND_LABELS: Record<PartKind, string> = {
  sphere: 'Шар',
  ellipsoid: 'Овал',
  capsule: 'Колбаска',
  box: 'Брусок',
  torus: 'Кольцо',
  cylinder: 'Цилиндр',
  cone: 'Конус',
  drop: 'Капля',
}

const STYLE_LABELS: Record<TextStyle, string> = {
  coil: 'Жгуты',
  slab: 'Пласт',
  puffy: 'Пышные',
}

function selectedPart(document: StudioDocument): ClayPart | null {
  return document.parts.find((part) => part.id === document.selectedPartId) ?? null
}

export default function App() {
  const [document, setDocument] = useState<StudioDocument>(() => documentForPreset('tabletop'))
  const [playing, setPlaying] = useState(false)
  const [scrubTime, setScrubTime] = useState<number | null>(0)
  const [note, setNote] = useState('Сцена собрана из пластилина')
  const runtimeRef = useRef<ClayRuntime | null>(null)
  const part = selectedPart(document)

  const applyPreset = (presetId: PresetId) => {
    setPlaying(false)
    setScrubTime(0)
    setDocument(documentForPreset(presetId))
    setNote(PRESET_TITLES[presetId])
  }

  const patchPart = (patch: Partial<ClayPart>) => {
    if (!part) {
      return
    }
    setDocument((current) => ({
      ...current,
      parts: current.parts.map((item) => (item.id === part.id ? { ...item, ...patch } : item)),
    }))
  }

  const addPart = (kind: PartKind) => {
    const created: ClayPart = {
      id: nextPartId(document.parts),
      name: KIND_LABELS[kind],
      kind,
      color: CLAY_PALETTE[document.parts.length % CLAY_PALETTE.length],
      position: { x: 0.2, y: 0.45, z: 0.35 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      squish: 1,
      size: 0.18,
    }
    setDocument((current) => ({
      ...current,
      parts: [...current.parts, created],
      selectedPartId: created.id,
    }))
  }

  const removePart = () => {
    if (!part || document.parts.length < 2) {
      return
    }
    setDocument((current) => ({
      ...current,
      parts: current.parts.filter((item) => item.id !== part.id),
      selectedPartId: current.parts.find((item) => item.id !== part.id)?.id ?? null,
    }))
  }

  const addPose = () => {
    const time = runtimeRef.current?.clock().time ?? 0
    const pose = capturePose(document.parts, time, `Поза ${document.poses.length + 1}`, `pose-${Date.now()}`)
    setDocument((current) => ({ ...current, poses: upsertPose(current.poses, pose) }))
    setNote('Поза записана')
  }

  const updatePose = () => {
    const time = runtimeRef.current?.clock().time ?? 0
    const nearest = [...document.poses].sort((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time))[0]
    if (!nearest) {
      addPose()
      return
    }
    const pose = capturePose(document.parts, nearest.time, nearest.label, nearest.id)
    setDocument((current) => ({ ...current, poses: upsertPose(current.poses, pose) }))
    setNote('Поза обновлена')
  }

  const removePose = () => {
    const time = runtimeRef.current?.clock().time ?? 0
    const nearest = [...document.poses].sort((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time))[0]
    if (!nearest) {
      return
    }
    setDocument((current) => ({ ...current, poses: deletePose(current.poses, nearest.id) }))
    setNote('Поза удалена')
  }

  const exportPng = () => {
    const runtime = runtimeRef.current
    if (!runtime) {
      return
    }
    downloadDataUrl(runtime.snapshotName(), runtime.snapshotPng())
    setNote('Снимок PNG сохранён')
  }

  const exportGlb = async () => {
    const runtime = runtimeRef.current
    if (!runtime) {
      return
    }
    const buffer = await runtime.exportGlb()
    downloadBlob(runtime.glbName(), new Blob([buffer], { type: 'model/gltf-binary' }))
    setNote('Модель GLB сохранена')
  }

  useEffect(() => {
    if (!playing) {
      return
    }
    let frame = 0
    const tick = () => {
      setScrubTime(runtimeRef.current?.clock().time ?? 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const timeLabel = useMemo(() => {
    const time = scrubTime ?? 0
    return `${time.toFixed(2)} с`
  }, [scrubTime])

  return (
    <div className="relative h-full overflow-hidden bg-[#140e0b] text-[#f6eadc]">
      <Viewport
        document={document}
        playing={playing}
        scrubTime={playing ? null : scrubTime}
        runtimeRef={runtimeRef}
        onPick={(partId) => {
          if (partId) {
            setDocument((current) => ({ ...current, selectedPartId: partId }))
          }
        }}
      />

      <header className="absolute top-0 right-0 left-0 z-20 flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#140e0b]/88 px-3 py-2 backdrop-blur-md">
        <div className="mr-2">
          <div className="text-sm font-semibold tracking-wide">Студия пластилиновой анимации</div>
          <div className="text-[11px] text-[#d7c2ad]">Настольная глина, титры и покадровая шкала</div>
        </div>
        {PRESET_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className={`rounded-full px-3 py-1 text-sm ${
              document.presetId === id ? 'bg-[#d8453b] text-white' : 'bg-white/8 text-[#f6eadc]'
            }`}
            onClick={() => applyPreset(id)}
          >
            {PRESET_TITLES[id]}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button type="button" className="rounded-md bg-white/10 px-3 py-1 text-sm" onClick={exportPng}>
            Снимок PNG
          </button>
          <button type="button" className="rounded-md bg-[#f3c871] px-3 py-1 text-sm text-[#2a1b12]" onClick={() => void exportGlb()}>
            Экспорт GLB
          </button>
        </div>
      </header>

      <aside className="absolute top-16 right-3 bottom-28 z-20 w-[300px] overflow-y-auto rounded-xl border border-white/10 bg-[#1b130f]/90 p-3 text-sm shadow-xl backdrop-blur-md">
        <section className="mb-3">
          <h2 className="mb-2 text-xs tracking-[0.16em] text-[#d7c2ad] uppercase">Глина</h2>
          <label className="mb-2 block">
            Отпечатки пальцев
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={document.material.prints}
              onChange={(event) =>
                setDocument((current) => ({
                  ...current,
                  material: { ...current.material, prints: Number(event.target.value) },
                }))
              }
            />
          </label>
          <label className="mb-2 block">
            Шероховатость
            <input
              type="range"
              min={0}
              max={2}
              step={0.01}
              value={document.material.detail}
              onChange={(event) =>
                setDocument((current) => ({
                  ...current,
                  material: { ...current.material, detail: Number(event.target.value) },
                }))
              }
            />
          </label>
          <label className="mb-2 block">
            Мягкость сопряжения
            <input
              type="range"
              min={0.01}
              max={0.22}
              step={0.005}
              value={document.blend}
              onChange={(event) => setDocument((current) => ({ ...current, blend: Number(event.target.value) }))}
            />
          </label>
        </section>

        <section className="mb-3">
          <h2 className="mb-2 text-xs tracking-[0.16em] text-[#d7c2ad] uppercase">Студийный свет</h2>
          <div className="flex flex-wrap gap-1">
            {LIGHT_NAMES.map((light) => (
              <button
                key={light}
                type="button"
                className={`rounded-full px-2 py-1 text-xs ${
                  document.light === light ? 'bg-[#f3c871] text-[#2a1b12]' : 'bg-white/8'
                }`}
                onClick={() => setDocument((current) => ({ ...current, light }))}
              >
                {LIGHT_LABELS[light]}
              </button>
            ))}
          </div>
        </section>

        {document.presetId === 'titles' ? (
          <section className="mb-3">
            <h2 className="mb-2 text-xs tracking-[0.16em] text-[#d7c2ad] uppercase">Титры</h2>
            <input
              className="mb-2 w-full rounded-md border border-white/10 bg-black/20 px-2 py-1"
              value={document.titles.text}
              onChange={(event) =>
                setDocument((current) => ({
                  ...current,
                  titles: { ...current.titles, text: event.target.value },
                }))
              }
            />
            <div className="mb-2 flex gap-1">
              {(['coil', 'slab', 'puffy'] as TextStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  className={`rounded-full px-2 py-1 text-xs ${
                    document.titles.style === style ? 'bg-[#d8453b]' : 'bg-white/8'
                  }`}
                  onClick={() =>
                    setDocument((current) => ({
                      ...current,
                      titles: { ...current.titles, style },
                    }))
                  }
                >
                  {STYLE_LABELS[style]}
                </button>
              ))}
            </div>
            <label className="mb-2 block">
              Толщина штриха
              <input
                type="range"
                min={0.06}
                max={0.16}
                step={0.005}
                value={document.titles.weight}
                onChange={(event) =>
                  setDocument((current) => ({
                    ...current,
                    titles: { ...current.titles, weight: Number(event.target.value) },
                  }))
                }
              />
            </label>
            <label className="mb-2 block">
              Глубина и сжатие
              <input
                type="range"
                min={0.16}
                max={0.42}
                step={0.01}
                value={document.titles.depth}
                onChange={(event) =>
                  setDocument((current) => ({
                    ...current,
                    titles: { ...current.titles, depth: Number(event.target.value) },
                  }))
                }
              />
            </label>
            <div className="flex gap-1">
              {CLAY_PALETTE.slice(0, 6).map((color, index) => (
                <button
                  key={color}
                  type="button"
                  className="h-6 w-6 rounded-full border border-white/20"
                  style={{ background: `#${color.toString(16).padStart(6, '0')}` }}
                  onClick={() =>
                    setDocument((current) => {
                      const colors = [...current.titles.colors]
                      colors[index] = color
                      return { ...current, titles: { ...current.titles, colors } }
                    })
                  }
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mb-3">
          <h2 className="mb-2 text-xs tracking-[0.16em] text-[#d7c2ad] uppercase">Детали</h2>
          <div className="mb-2 flex flex-wrap gap-1">
            {PART_KINDS.map((kind) => (
              <button key={kind} type="button" className="rounded-md bg-white/8 px-2 py-1 text-xs" onClick={() => addPart(kind)}>
                + {KIND_LABELS[kind]}
              </button>
            ))}
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {document.parts.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`rounded-full px-2 py-1 text-xs ${
                  document.selectedPartId === item.id ? 'bg-[#5a9fd6]' : 'bg-white/8'
                }`}
                onClick={() => setDocument((current) => ({ ...current, selectedPartId: item.id }))}
              >
                {item.name}
              </button>
            ))}
          </div>
          {part ? (
            <div className="space-y-2">
              <div className="flex gap-1">
                {CLAY_PALETTE.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="h-5 w-5 rounded-full border border-white/20"
                    style={{ background: `#${color.toString(16).padStart(6, '0')}` }}
                    onClick={() => patchPart({ color })}
                  />
                ))}
              </div>
              <label className="block">
                Сдвиг X
                <input
                  type="range"
                  min={-1.6}
                  max={1.6}
                  step={0.01}
                  value={part.position.x}
                  onChange={(event) => patchPart({ position: { ...part.position, x: Number(event.target.value) } })}
                />
              </label>
              <label className="block">
                Сдвиг Y
                <input
                  type="range"
                  min={0}
                  max={1.8}
                  step={0.01}
                  value={part.position.y}
                  onChange={(event) => patchPart({ position: { ...part.position, y: Number(event.target.value) } })}
                />
              </label>
              <label className="block">
                Масштаб
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.01}
                  value={part.scale.x}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    patchPart({ scale: { x: value, y: value, z: value } })
                  }}
                />
              </label>
              <label className="block">
                Сжатие
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.01}
                  value={part.squish}
                  onChange={(event) => patchPart({ squish: Number(event.target.value) })}
                />
              </label>
              <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-xs" onClick={removePart}>
                Удалить деталь
              </button>
            </div>
          ) : null}
        </section>
      </aside>

      <footer className="absolute right-3 bottom-3 left-3 z-20 rounded-xl border border-white/10 bg-[#1b130f]/92 p-3 backdrop-blur-md">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-md bg-[#d8453b] px-3 py-1 text-sm"
            onClick={() => {
              if (playing) {
                setPlaying(false)
                setScrubTime(runtimeRef.current?.clock().time ?? 0)
                return
              }
              setPlaying(true)
            }}
          >
            {playing ? 'Пауза' : 'Пуск'}
          </button>
          {FPS_CHOICES.map((fps) => (
            <button
              key={fps}
              type="button"
              className={`rounded-full px-2 py-1 text-xs ${document.fps === fps ? 'bg-[#f3c871] text-[#2a1b12]' : 'bg-white/8'}`}
              onClick={() => setDocument((current) => ({ ...current, fps: fps as StopMotionFps }))}
            >
              {fps} кадр/с
            </button>
          ))}
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={document.jitter}
              onChange={(event) => setDocument((current) => ({ ...current, jitter: event.target.checked }))}
            />
            Дрожание глины
          </label>
          <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-xs" onClick={addPose}>
            Записать позу
          </button>
          <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-xs" onClick={updatePose}>
            Обновить позу
          </button>
          <button type="button" className="rounded-md bg-white/10 px-2 py-1 text-xs" onClick={removePose}>
            Удалить позу
          </button>
          <span className="ml-auto text-xs text-[#d7c2ad]">
            {timeLabel} · {note}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={document.duration}
          step={1 / document.fps}
          value={scrubTime ?? 0}
          onChange={(event) => {
            setPlaying(false)
            setScrubTime(Number(event.target.value))
          }}
        />
        <div className="mt-2 flex flex-wrap gap-1">
          {document.poses.map((pose) => (
            <button
              key={pose.id}
              type="button"
              className="rounded-full bg-white/8 px-2 py-1 text-[11px]"
              onClick={() => {
                setPlaying(false)
                setScrubTime(pose.time)
              }}
            >
              {pose.label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}
