import { useEffect, useMemo, useRef, useState } from 'react'
import scultaWasmUrl from 'sculta-3d/sculta.wasm?url'
import { PRESETS, defaultCode, presetById } from './domain/presets.ts'
import type { CameraPreset, DisplayMode, EvalResult, ParamMap, PresetId } from './domain/types.ts'
import { evaluateScript } from './engine/evaluate.ts'
import { downloadBytes } from './ui/download.ts'
import { Viewport } from './ui/Viewport.tsx'

const CAMERA_LABELS: { id: CameraPreset; label: string }[] = [
  { id: 'iso', label: 'Изометрия' },
  { id: 'top', label: 'Сверху' },
  { id: 'front', label: 'Спереди' },
  { id: 'fit', label: 'Вписать' },
]

const MODE_LABELS: { id: DisplayMode; label: string }[] = [
  { id: 'solid', label: 'Твёрдое тело' },
  { id: 'wire', label: 'Сетка' },
  { id: 'xray', label: 'Рентген' },
]

export default function App() {
  const [presetId, setPresetId] = useState<PresetId>('flange')
  const preset = presetById(presetId)
  const [params, setParams] = useState<ParamMap>(preset.defaults)
  const [code, setCode] = useState(() => defaultCode('flange'))
  const [codeDirty, setCodeDirty] = useState(false)
  const [result, setResult] = useState<EvalResult | null>(null)
  const [busy, setBusy] = useState(true)
  const [mode, setMode] = useState<DisplayMode>('solid')
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso')
  const [cameraNonce, setCameraNonce] = useState(0)
  const requestRef = useRef(0)

  const glb = result && result.kind !== 'error' ? result.glb : null
  const mesh = result && result.kind !== 'error' ? result.mesh : null
  const contracts = result && result.kind !== 'error' ? result.contracts : []

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const request = ++requestRef.current
      setBusy(true)
      void evaluateScript(code, scultaWasmUrl).then((next) => {
        if (request !== requestRef.current) return
        setResult(next)
        setBusy(false)
      })
    }, 40)
    return () => window.clearTimeout(handle)
  }, [code])

  const statusText = useMemo(() => {
    if (busy) return 'Пересчёт WASM'
    if (!result) return 'Ожидание движка'
    if (result.kind === 'error') return 'Ошибка скрипта'
    if (result.kind === 'contract') return 'Контракт нарушен'
    return 'Контракты выполнены'
  }, [busy, result])

  function selectPreset(id: PresetId) {
    const next = presetById(id)
    setPresetId(id)
    setParams(next.defaults)
    setCode(next.build(next.defaults))
    setCodeDirty(false)
    setCameraNonce((value) => value + 1)
  }

  function updateParam(key: string, value: number) {
    const next = { ...params, [key]: value }
    setParams(next)
    setCode(preset.build(next))
    setCodeDirty(false)
  }

  function violateGap() {
    if (presetId !== 'hinge') selectPreset('hinge')
    const hinge = presetById('hinge')
    const next = { ...(presetId === 'hinge' ? params : hinge.defaults), gap: 0.4 }
    setPresetId('hinge')
    setParams(next)
    setCode(hinge.build(next))
    setCodeDirty(false)
  }

  function exportGlb() {
    if (!result || result.kind === 'error') return
    downloadBytes(result.glb, `${presetId}.glb`, 'model/gltf-binary')
  }

  function exportStl() {
    if (!result || result.kind === 'error') return
    downloadBytes(result.stl, `${presetId}.stl`, 'model/stl')
  }

  return (
    <div className="studio">
      <header className="studio-header">
        <div>
          <p className="eyebrow">Sculta-Pipe · sculta-3d WASM</p>
          <h1>Студия параметрического CAD · Sculta WASM</h1>
        </div>
        <div className="header-meta">
          <span className={`status-pill ${result?.kind === 'contract' || result?.kind === 'error' ? 'bad' : 'ok'}`}>
            {statusText}
          </span>
          <span className="mono">
            {result ? `${result.elapsedMs.toFixed(1)} мс` : '—'}
          </span>
        </div>
      </header>

      <main className="studio-grid">
        <section className="pane left-pane">
          <div className="pane-block">
            <h2>Пресеты</h2>
            <div className="preset-list">
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === presetId ? 'preset active' : 'preset'}
                  onClick={() => selectPreset(item.id)}
                >
                  <strong>{item.title}</strong>
                  <span>{item.summary}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pane-block">
            <div className="row-between">
              <h2>Параметры</h2>
              {presetId === 'hinge' ? (
                <button type="button" className="danger" onClick={violateGap}>
                  Нарушить зазор (проверка контракта)
                </button>
              ) : (
                <button type="button" className="ghost" onClick={violateGap}>
                  Нарушить зазор (проверка контракта)
                </button>
              )}
            </div>
            <div className="sliders">
              {preset.params.map((spec) => (
                <label key={spec.key} className="slider">
                  <span>
                    {spec.label}
                    <b>
                      {formatParam(params[spec.key] ?? spec.min)} {spec.unit}
                    </b>
                  </span>
                  <input
                    type="range"
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    value={params[spec.key] ?? spec.min}
                    onChange={(event) => updateParam(spec.key, Number(event.target.value))}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="pane-block grow">
            <div className="row-between">
              <h2>Редактор Sculta-Pipe</h2>
              {codeDirty ? <span className="hint">скрипт изменён вручную</span> : <span className="hint">скрипт собран из параметров</span>}
            </div>
            <textarea
              className="code"
              spellCheck={false}
              value={code}
              onChange={(event) => {
                setCode(event.target.value)
                setCodeDirty(true)
              }}
            />
            {result?.kind === 'error' ? <pre className="diag">{result.diagnostic}</pre> : null}
          </div>
        </section>

        <section className="pane right-pane">
          <div className="toolbar">
            <div className="btn-row">
              {CAMERA_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={cameraPreset === item.id ? 'active' : ''}
                  onClick={() => {
                    setCameraPreset(item.id)
                    setCameraNonce((value) => value + 1)
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="btn-row">
              {MODE_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={mode === item.id ? 'active' : ''}
                  onClick={() => setMode(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="btn-row">
              <button type="button" onClick={exportGlb} disabled={!glb}>
                Скачать GLB
              </button>
              <button type="button" onClick={exportStl} disabled={!glb}>
                Скачать STL
              </button>
            </div>
          </div>

          <Viewport glb={glb} mode={mode} cameraPreset={cameraPreset} cameraNonce={cameraNonce} />

          <div className="audit">
            <div className="mesh-badges">
              <span className={mesh?.watertight ? 'badge ok' : 'badge bad'}>
                {mesh?.watertight ? 'Замкнутая сетка / Watertight' : 'Сетка не замкнута'}
              </span>
              <span className="badge">треугольники {mesh ? mesh.triangles : '—'}</span>
              <span className="badge">вершины {mesh ? mesh.vertices : '—'}</span>
              <span className="badge">
                габарит{' '}
                {mesh
                  ? `${mesh.sizeMm[0].toFixed(2)} × ${mesh.sizeMm[1].toFixed(2)} × ${mesh.sizeMm[2].toFixed(2)} мм`
                  : '—'}
              </span>
              <span className="badge">WASM {result ? `${result.elapsedMs.toFixed(1)} мс` : '—'}</span>
            </div>

            <h2>Панель геометрических контрактов (assert)</h2>
            {result?.kind === 'contract' ? <pre className="diag">{result.diagnostic}</pre> : null}
            <ul className="contract-list">
              {contracts.map((check) => (
                <li key={check.source} className={check.status}>
                  <div>
                    <strong>{check.message}</strong>
                    <code>{check.source}</code>
                    <span>{check.detail}</span>
                  </div>
                  <em>{statusLabel(check.status)}</em>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  )
}

function formatParam(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function statusLabel(status: 'pass' | 'fail' | 'skipped'): string {
  switch (status) {
    case 'pass':
      return 'Пройден'
    case 'fail':
      return 'Нарушен'
    case 'skipped':
      return 'Не проверялся'
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}
