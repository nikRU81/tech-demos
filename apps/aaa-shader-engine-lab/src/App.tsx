import { useEffect, useMemo, useRef, useState } from 'react'
import { mount } from './engine/host'
import { parseViewerQuery, serializeViewerQuery, cycleScene } from './engine/query'
import { sceneById, sceneDuration } from './engine/scenes/registry'
import type {
  CompareState,
  EngineUniforms,
  FrameStats,
  SceneHandle,
  SceneId,
  ViewMode,
} from './engine/types'
import { DEFAULT_UNIFORMS } from './engine/types'
import { VIEW_MODES, cycleViewMode } from './engine/view-modes'

const EMPTY_STATS: FrameStats = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  passes: [],
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<SceneHandle | null>(null)
  const initial = useMemo(
    () => parseViewerQuery(window.location.search, sceneDuration),
    [],
  )
  const [scene, setScene] = useState<SceneId>(initial.scene)
  const [mode, setMode] = useState<ViewMode>(initial.mode)
  const [time, setTime] = useState(initial.t)
  const [playing, setPlaying] = useState(true)
  const [free, setFree] = useState(false)
  const [statsOn, setStatsOn] = useState(true)
  const [inspector, setInspector] = useState(true)
  const [stats, setStats] = useState<FrameStats>(EMPTY_STATS)
  const [uniforms, setUniforms] = useState<EngineUniforms>(DEFAULT_UNIFORMS)
  const [compare, setCompare] = useState<CompareState>({
    enabled: false,
    split: 0.5,
    debugMode: initial.mode === 'final' ? 'normals' : initial.mode,
  })
  const duration = sceneDuration(scene)
  const title = sceneById(scene).title

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handle = mount(canvas, {
      scene: initial.scene,
      t: initial.t,
      mode: initial.mode,
      playing: true,
      onStats: setStats,
      onTime: setTime,
    })
    handleRef.current = handle
    return () => {
      handle.dispose()
      handleRef.current = null
    }
  }, [initial])

  const sceneReady = useRef(false)
  useEffect(() => {
    if (!sceneReady.current) {
      sceneReady.current = true
      return
    }
    handleRef.current?.setScene(scene)
    handleRef.current?.setTime(0)
    setTime(0)
  }, [scene])

  useEffect(() => {
    handleRef.current?.setMode(mode)
  }, [mode])

  useEffect(() => {
    handleRef.current?.setPlaying(playing)
  }, [playing])

  useEffect(() => {
    handleRef.current?.setUniforms(uniforms)
  }, [uniforms])

  useEffect(() => {
    handleRef.current?.setCompare(compare)
  }, [compare])

  useEffect(() => {
    handleRef.current?.setFreeCamera(free)
  }, [free])

  useEffect(() => {
    const query = serializeViewerQuery({ scene, t: time, mode })
    const next = `${window.location.pathname}${query}`
    window.history.replaceState(null, '', next)
  }, [scene, time, mode])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return
      if (event.code === 'Space') {
        event.preventDefault()
        setPlaying((value) => !value)
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault()
        setPlaying(false)
        const fps = sceneById(scene).fps
        const next = time - 1 / fps
        handleRef.current?.setPlaying(false)
        handleRef.current?.setTime(next)
        setTime(next < 0 ? next + duration : next)
      } else if (event.code === 'ArrowRight') {
        event.preventDefault()
        setPlaying(false)
        const fps = sceneById(scene).fps
        const next = time + 1 / fps
        handleRef.current?.setPlaying(false)
        handleRef.current?.setTime(next)
        setTime(next % duration)
      } else if (event.code === 'KeyV') {
        setFree((value) => !value)
      } else if (event.code === 'KeyR') {
        handleRef.current?.resetCamera()
      } else if (event.code === 'KeyG') {
        setStatsOn((value) => !value)
      } else if (event.code === 'KeyF') {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void document.documentElement.requestFullscreen()
      } else if (event.code === 'KeyM') {
        setMode((value) => cycleViewMode(value, event.shiftKey ? -1 : 1))
      } else if (event.key === '[') {
        setScene((value) => cycleScene(value, -1))
      } else if (event.key === ']') {
        setScene((value) => cycleScene(value, 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [duration, scene, time])

  const onScrub = (value: number) => {
    setPlaying(false)
    handleRef.current?.setPlaying(false)
    handleRef.current?.setTime(value)
    setTime(value)
  }

  const onSplitDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.parentElement?.getBoundingClientRect()
    if (!rect) return
    const move = (ev: PointerEvent) => {
      const split = Math.min(0.95, Math.max(0.05, (ev.clientX - rect.left) / rect.width))
      setCompare((prev) => ({ ...prev, enabled: true, split }))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <strong>Лаборатория шейдерного движка</strong>
          <span>{title}</span>
        </div>
        <div className="pills">
          <button className={scene === 'watchmaker' ? 'on' : ''} onClick={() => setScene('watchmaker')}>
            Хронометр
          </button>
          <button
            className={scene === 'orbital-foundry' ? 'on' : ''}
            onClick={() => setScene('orbital-foundry')}
          >
            Орбитальная верфь
          </button>
        </div>
        <label className="mode">
          Проход
          <select value={mode} onChange={(event) => setMode(event.target.value as ViewMode)}>
            {VIEW_MODES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => setFree((value) => !value)}>{free ? 'Камера сцены' : 'Свободная камера'}</button>
        <button onClick={() => setInspector((value) => !value)}>Инспектор</button>
        <button
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen()
            else void document.documentElement.requestFullscreen()
          }}
        >
          Полный экран
        </button>
      </header>

      <div className="stage">
        <canvas ref={canvasRef} className="view" />
        {compare.enabled ? (
          <div
            className="split"
            style={{ left: `${compare.split * 100}%` }}
            onPointerDown={onSplitDrag}
          />
        ) : null}
        {statsOn ? (
          <aside className="stats">
            <div>{stats.fps.toFixed(0)} кадр/с</div>
            <div>{stats.frameMs.toFixed(2)} мс</div>
            <div>вызовы {stats.drawCalls}</div>
            <div>треуг. {stats.triangles}</div>
            <div>{stats.passes.join(' · ')}</div>
          </aside>
        ) : null}
        {inspector ? (
          <aside className="inspector">
            <h2>Инспектор</h2>
            <Slider
              label="Азимут ключа"
              min={-3.14}
              max={3.14}
              step={0.01}
              value={uniforms.keyAzimuth}
              onChange={(keyAzimuth) => setUniforms((prev) => ({ ...prev, keyAzimuth }))}
            />
            <Slider
              label="Высота ключа"
              min={0.05}
              max={1.4}
              step={0.01}
              value={uniforms.keyElevation}
              onChange={(keyElevation) => setUniforms((prev) => ({ ...prev, keyElevation }))}
            />
            <Slider
              label="Экспозиция"
              min={0.3}
              max={2.2}
              step={0.01}
              value={uniforms.exposure}
              onChange={(exposure) => setUniforms((prev) => ({ ...prev, exposure }))}
            />
            <Slider
              label="Шероховатость"
              min={0.3}
              max={1.8}
              step={0.01}
              value={uniforms.roughnessScale}
              onChange={(roughnessScale) => setUniforms((prev) => ({ ...prev, roughnessScale }))}
            />
            <Slider
              label="Скорость"
              min={0.1}
              max={2.5}
              step={0.01}
              value={uniforms.animSpeed}
              onChange={(animSpeed) => setUniforms((prev) => ({ ...prev, animSpeed }))}
            />
            <label className="check">
              <input
                type="checkbox"
                checked={compare.enabled}
                onChange={(event) =>
                  setCompare((prev) => ({
                    ...prev,
                    enabled: event.target.checked,
                    debugMode: mode === 'final' ? prev.debugMode : mode,
                  }))
                }
              />
              Сравнение с финалом
            </label>
            <label className="mode">
              Правая сторона
              <select
                value={compare.debugMode}
                onChange={(event) =>
                  setCompare((prev) => ({ ...prev, debugMode: event.target.value as ViewMode }))
                }
              >
                {VIEW_MODES.filter((item) => item.id !== 'final').map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="hint">
              Пробел ход, стрелки кадр, V камера, WASD ход, R сброс, M проход, G статистика, F экран, [ ]
              сцена.
            </p>
          </aside>
        ) : null}
      </div>

      <footer className="timeline">
        <button onClick={() => setPlaying((value) => !value)}>{playing ? 'Пауза' : 'Ход'}</button>
        <input
          type="range"
          min={0}
          max={duration}
          step={1 / 60}
          value={Math.min(time, duration)}
          onChange={(event) => onScrub(Number(event.target.value))}
        />
        <span>
          t = {time.toFixed(3)} / {duration.toFixed(0)} с
        </span>
      </footer>
    </div>
  )
}

function Slider(props: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {props.label}
        <em>{props.value.toFixed(2)}</em>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(event) => props.onChange(Number(event.target.value))}
      />
    </label>
  )
}
