import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AgentSession, SCENARIOS } from './engine/loop.ts'
import { seedHome } from './engine/homeFs.ts'
import { recall } from './engine/recall.ts'
import { assemblePrompt } from './engine/promptAssembler.ts'
import { compareEconomics } from './engine/economics.ts'
import { scrub } from './engine/secretMask.ts'
import type { ScenarioId, TurnRecord } from './engine/types.ts'

type TabId = 'loop' | 'home' | 'git' | 'econ'

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'loop', label: 'Рабочий цикл' },
  { id: 'home', label: 'Дом ~/.mote и Recall' },
  { id: 'git', label: 'История Git' },
  { id: 'econ', label: 'Экономика токенов' },
]

export default function App() {
  const [tab, setTab] = useState<TabId>('loop')
  const [scale, setScale] = useState(false)
  const [session, setSession] = useState(() => new AgentSession(seedHome()))
  const [rev, setRev] = useState(0)
  const [turns, setTurns] = useState<TurnRecord[]>([])
  const [activeTurn, setActiveTurn] = useState<TurnRecord | null>(null)
  const [custom, setCustom] = useState('checkout 5xx incident')
  const [userId, setUserId] = useState('mira')
  const [selectedPath, setSelectedPath] = useState('BODY.md')
  const [editor, setEditor] = useState(() => session.home.read('BODY.md'))
  const [soulGuard, setSoulGuard] = useState('')
  const [recallQuery, setRecallQuery] = useState('billing signature canary')
  const [recallOut, setRecallOut] = useState(() => recall(session.home, 'billing signature canary'))
  const [commitId, setCommitId] = useState<string | null>(session.git.head)
  const [skills, setSkills] = useState(734)
  const [mcpServers, setMcpServers] = useState(4)
  const [mcpTools, setMcpTools] = useState(12)
  const [econTurns, setEconTurns] = useState(16)
  const [bodyInPrompt, setBodyInPrompt] = useState(4000)
  const [learnAfter, setLearnAfter] = useState(8)
  const [cacheHitRate, setCacheHitRate] = useState(0.9)

  const assembled = useMemo(
    () => assemblePrompt(session.home, session.cfg, { date: '2026-12-29', previousHash: session.frozenHash }),
    [session, turns, rev],
  )
  const economics = useMemo(
    () =>
      compareEconomics({
        skills,
        mcpServers,
        mcpToolsPerServer: mcpTools,
        turns: econTurns,
        bodyInPrompt,
        learnAfter,
        cacheHitRate,
        provider: 'anthropic',
      }),
    [skills, mcpServers, mcpTools, econTurns, bodyInPrompt, learnAfter, cacheHitRate],
  )

  function refresh(next: AgentSession, turn?: TurnRecord) {
    setSession(next)
    setRev((value) => value + 1)
    setTurns([...next.turns])
    if (turn) setActiveTurn(turn)
    setCommitId(next.git.head)
    if (next.home.exists(selectedPath)) setEditor(next.home.read(selectedPath))
  }

  function runScenario(id: ScenarioId) {
    const turn = session.runScenario(id)
    refresh(session, turn)
  }

  function runCustom() {
    const turn = session.runCustom(userId, custom)
    refresh(session, turn)
  }

  function toggleScale() {
    const nextScale = !scale
    setScale(nextScale)
    const next = new AgentSession(seedHome({ skillScale: nextScale ? 734 : 0 }))
    setSession(next)
    setTurns([])
    setActiveTurn(null)
    setSelectedPath('BODY.md')
    setEditor(next.home.read('BODY.md'))
    setCommitId(next.git.head)
    setRecallOut(recall(next.home, recallQuery))
  }

  function openFile(path: string) {
    setSelectedPath(path)
    setEditor(session.home.read(path))
    setSoulGuard('')
  }

  function saveFile() {
    if (selectedPath === 'SOUL.md') {
      setSoulGuard('SOUL.md меняет только владелец. Сохранение из редактора агента закрыто.')
      return
    }
    session.home.write(selectedPath, editor)
    session.git.commit(`edit ${selectedPath}`)
    refresh(session)
  }

  function runRecall() {
    setRecallOut(recall(session.home, recallQuery))
  }

  function revertCommit() {
    if (!commitId) return
    session.git.revert(commitId)
    refresh(session)
    if (session.home.exists(selectedPath)) setEditor(session.home.read(selectedPath))
  }

  const files = session.home.list().filter((path) => !path.startsWith('sessions/'))
  const body = session.home.read('BODY.md')
  const shownCommit = commitId ? session.git.show(commitId) : null

  return (
    <div className="min-h-screen bg-[#0c1016] text-[#d7dde6]">
      <header className="border-b border-[#243041] px-5 py-3 flex items-end justify-between gap-4">
        <div>
          <div className="text-[11px] tracking-[0.18em] text-[#7f8da3] uppercase">Harbor Relay · Northline Ops</div>
          <h1 className="text-xl font-semibold text-white">Рабочий стол агента Mote</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="mono text-[#9fb0c7]">{assembled.skillCount} навыков</span>
          <button
            type="button"
            onClick={toggleScale}
            className="border border-[#334155] px-3 py-1 text-[#d7dde6] hover:bg-[#16202c]"
          >
            {scale ? 'Вернуть 18 навыков' : 'Масштаб 734 навыка'}
          </button>
        </div>
      </header>

      <nav className="flex gap-1 border-b border-[#243041] px-4">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-tab={item.id}
            onClick={() => setTab(item.id)}
            className={`px-3 py-2 text-sm ${tab === item.id ? 'border-b-2 border-[#6cb6ff] text-white' : 'text-[#8ea0b8]'}`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'loop' && (
        <section className="grid grid-cols-[280px_1fr_320px] gap-3 p-4 min-h-[calc(100vh-110px)]">
          <aside className="border border-[#243041] bg-[#101722] p-3 space-y-2">
            <div className="text-xs uppercase tracking-wider text-[#7f8da3]">Сценарии</div>
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                data-scenario={scenario.id}
                onClick={() => runScenario(scenario.id)}
                className="block w-full text-left border border-[#2b3a4d] px-2 py-2 text-sm hover:bg-[#16202c]"
              >
                {scenario.title}
              </button>
            ))}
            <label className="block text-xs text-[#7f8da3] pt-2">Пользователь</label>
            <select
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
              className="w-full bg-[#0c1016] border border-[#2b3a4d] px-2 py-1"
            >
              <option value="mira">mira</option>
              <option value="oren">oren</option>
            </select>
            <textarea
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              className="w-full h-20 bg-[#0c1016] border border-[#2b3a4d] px-2 py-1 text-sm"
            />
            <button type="button" onClick={runCustom} className="w-full bg-[#1d4e89] px-2 py-1 text-sm text-white">
              Запустить запрос
            </button>
          </aside>

          <div className="border border-[#243041] bg-[#101722] p-3 overflow-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs uppercase tracking-wider text-[#7f8da3]">Ход и инструменты</div>
              <CacheBadge hit={activeTurn?.cacheHit ?? assembled.cache.hit} hash={assembled.prefixHash} />
            </div>
            {!activeTurn && <p className="text-sm text-[#8ea0b8]">Запустите сценарий или свой запрос.</p>}
            {activeTurn && (
              <div className="space-y-3">
                <pre className="mono text-xs whitespace-pre-wrap text-[#c5d0de]">{clipPrompt(activeTurn.prompt)}</pre>
                {activeTurn.toolCalls.map((call) => (
                  <div key={call.id} className="border border-[#2b3a4d] p-2">
                    <div className="flex justify-between text-xs text-[#9fb0c7]">
                      <span className="mono">{call.name}</span>
                      <span>
                        {call.tokens} ток. {call.masked ? '· секрет скрыт' : ''}
                      </span>
                    </div>
                    <pre className="mono text-[11px] whitespace-pre-wrap mt-1 text-[#d7dde6]">
                      {JSON.stringify(call.input)}
                    </pre>
                    <pre
                      className={`mono text-[11px] whitespace-pre-wrap mt-1 ${call.masked ? 'bg-[#3a2a12] text-[#f0d7a2]' : 'text-[#b7c4d6]'}`}
                    >
                      {call.output}
                    </pre>
                  </div>
                ))}
                <div className="border border-[#2b3a4d] p-2 text-sm">{activeTurn.answer}</div>
                {activeTurn.lookBack && (
                  <div className="border border-[#6b4f1d] bg-[#241c10] p-2 text-sm" data-lookback="true">
                    Look-Back после {activeTurn.lookBack.toolCalls} вызовов. {activeTurn.lookBack.note}. SOUL.md{' '}
                    {activeTurn.lookBack.soulUntouched ? 'не тронут' : 'изменён'}.
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="border border-[#243041] bg-[#101722] p-3 space-y-2 text-sm">
            <div className="text-xs uppercase tracking-wider text-[#7f8da3]">Промпт и токены</div>
            <Row label="Хеш префикса" value={assembled.prefixHash} />
            <Row label="Токены промпта" value={String(assembled.breakdown.totalTokens)} />
            <Row label="SOUL" value={String(assembled.breakdown.soul)} />
            <Row label="BODY в промпте" value={`${assembled.breakdown.bodyShown} / хвост ${assembled.breakdown.bodyOverflow} симв.`} />
            <Row label="Кэш" value={assembled.cache.hit ? `HIT $${assembled.cache.hitUsd.toFixed(6)}` : `MISS $${assembled.cache.missUsd.toFixed(6)}`} />
            <Row label="Инструменты" value={assembled.tools.join(', ')} />
            <pre className="mono text-[10px] whitespace-pre-wrap max-h-[420px] overflow-auto text-[#9fb0c7] border border-[#2b3a4d] p-2">
              {assembled.text}
            </pre>
          </aside>
        </section>
      )}

      {tab === 'home' && (
        <section className="grid grid-cols-[260px_1fr_340px] gap-3 p-4 min-h-[calc(100vh-110px)]">
          <aside className="border border-[#243041] bg-[#101722] p-2 overflow-auto">
            {files.map((path) => (
              <button
                key={path}
                type="button"
                onClick={() => openFile(path)}
                className={`block w-full text-left mono text-[11px] px-2 py-1 ${selectedPath === path ? 'bg-[#1a2838] text-white' : 'text-[#9fb0c7]'}`}
              >
                {path}
              </button>
            ))}
          </aside>
          <div className="border border-[#243041] bg-[#101722] p-3 flex flex-col">
            <div className="flex justify-between items-center mb-2">
              <div className="mono text-sm">{selectedPath}</div>
              <button type="button" onClick={saveFile} className="bg-[#1d4e89] px-3 py-1 text-sm text-white">
                Сохранить
              </button>
            </div>
            {selectedPath === 'BODY.md' && (
              <div className="text-xs text-[#f0d7a2] mb-2">
                В промпт входят первые {session.cfg.body_in_prompt} символов. Сейчас {body.length} символов, маркер
                отсечки стоит на границе.
              </div>
            )}
            {soulGuard && <div className="text-xs text-[#f0a2a2] mb-2">{soulGuard}</div>}
            {selectedPath === 'BODY.md' ? (
              <BodyEditor value={editor} cutoff={session.cfg.body_in_prompt} onChange={setEditor} />
            ) : (
              <textarea
                value={editor}
                onChange={(event) => setEditor(event.target.value)}
                readOnly={selectedPath === 'SOUL.md'}
                className="mono flex-1 min-h-[480px] bg-[#0c1016] border border-[#2b3a4d] p-2 text-xs"
              />
            )}
          </div>
          <aside className="border border-[#243041] bg-[#101722] p-3 space-y-2">
            <div className="text-xs uppercase tracking-wider text-[#7f8da3]">mote recall</div>
            <input
              value={recallQuery}
              onChange={(event) => setRecallQuery(event.target.value)}
              className="w-full bg-[#0c1016] border border-[#2b3a4d] px-2 py-1 text-sm"
            />
            <button type="button" data-recall="run" onClick={runRecall} className="w-full bg-[#1d4e89] px-2 py-1 text-sm text-white">
              Искать
            </button>
            <div className="text-xs text-[#9fb0c7]">
              {recallOut.tokens} токенов · {recallOut.lines} строк · {recallOut.chars} символов
              {recallOut.capped ? ' · обрезано output_cap' : ''}
            </div>
            <pre className="mono text-[11px] whitespace-pre-wrap max-h-[520px] overflow-auto border border-[#2b3a4d] p-2">
              {scrub(session.home, recallOut.rendered)}
            </pre>
          </aside>
        </section>
      )}

      {tab === 'git' && (
        <section className="grid grid-cols-[320px_1fr] gap-3 p-4 min-h-[calc(100vh-110px)]">
          <aside className="border border-[#243041] bg-[#101722] p-2 overflow-auto">
            {session.git.log().map((commit) => (
              <button
                key={commit.id}
                type="button"
                onClick={() => setCommitId(commit.id)}
                className={`block w-full text-left border-b border-[#243041] px-2 py-2 ${commitId === commit.id ? 'bg-[#1a2838]' : ''}`}
              >
                <div className="mono text-xs text-[#6cb6ff]">{commit.id}</div>
                <div className="text-sm">{commit.message}</div>
                <pre className="mono text-[10px] text-[#8ea0b8] whitespace-pre-wrap">{commit.stat}</pre>
              </button>
            ))}
          </aside>
          <div className="border border-[#243041] bg-[#101722] p-3">
            <div className="flex justify-between items-center mb-3">
              <div className="text-sm">git show {commitId}</div>
              <button
                type="button"
                data-revert="commit"
                onClick={revertCommit}
                className="bg-[#7a2e2e] px-3 py-1 text-sm text-white"
              >
                Revert commit
              </button>
            </div>
            {shownCommit?.diffs.map((diff) => (
              <pre key={diff.path} className="mono text-[11px] whitespace-pre-wrap border border-[#2b3a4d] p-2 mb-2">
                {diff.text}
              </pre>
            ))}
          </div>
        </section>
      )}

      {tab === 'econ' && (
        <section className="p-4 space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <Slider label={`Навыки: ${skills}`} min={10} max={1000} value={skills} onChange={setSkills} />
            <Slider label={`MCP серверы: ${mcpServers}`} min={0} max={12} value={mcpServers} onChange={setMcpServers} />
            <Slider label={`Инструментов на сервер: ${mcpTools}`} min={1} max={30} value={mcpTools} onChange={setMcpTools} />
            <Slider label={`Ходы: ${econTurns}`} min={1} max={40} value={econTurns} onChange={setEconTurns} />
            <Slider label={`body_in_prompt: ${bodyInPrompt}`} min={0} max={8000} step={100} value={bodyInPrompt} onChange={setBodyInPrompt} />
            <Slider label={`learn_after: ${learnAfter}`} min={0} max={16} value={learnAfter} onChange={setLearnAfter} />
            <Slider
              label={`Доля попаданий в кэш: ${cacheHitRate.toFixed(2)}`}
              min={0}
              max={1}
              step={0.05}
              value={cacheHitRate}
              onChange={setCacheHitRate}
            />
          </div>
          <div className="grid grid-cols-4 gap-3 text-sm">
            <Stat label="Mote фикс. токены" value={String(economics.moteFixedTokens)} />
            <Stat label="Классика фикс. токены" value={String(economics.classicFixedTokens)} />
            <Stat label="Список навыков" value={`${economics.skillListTokens} ток.`} />
            <Stat label="Сессия Mote / классика" value={`$${economics.moteSessionUsd.toFixed(4)} / $${economics.classicSessionUsd.toFixed(4)}`} />
          </div>
          <div className="grid grid-cols-2 gap-3 h-[320px]">
            <div className="border border-[#243041] bg-[#101722] p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={economics.series}>
                  <CartesianGrid stroke="#243041" />
                  <XAxis dataKey="turn" stroke="#8ea0b8" />
                  <YAxis stroke="#8ea0b8" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="moteTokens" name="Mote" stroke="#6cb6ff" dot={false} />
                  <Line type="monotone" dataKey="classicTokens" name="Классика" stroke="#f0a36c" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="border border-[#243041] bg-[#101722] p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={economics.series}>
                  <CartesianGrid stroke="#243041" />
                  <XAxis dataKey="turn" stroke="#8ea0b8" />
                  <YAxis stroke="#8ea0b8" />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="moteUsd" name="Mote USD" stroke="#6cb6ff" fill="#1d4e89" />
                  <Area type="monotone" dataKey="classicUsd" name="Классика USD" stroke="#f0a36c" fill="#7a4a22" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function clipPrompt(prompt: string): string {
  const marker = '(From the harness, not from the person:'
  const at = prompt.indexOf(marker)
  if (at < 0) return prompt
  const head = prompt.slice(0, at).trim()
  const preface = prompt.slice(at)
  const clipped = preface.length > 420 ? `${preface.slice(0, 420)} …` : preface
  return `${head}\n\n${clipped}`
}

function CacheBadge({ hit, hash }: { hit: boolean; hash: string }) {
  return (
    <span className={`mono text-xs px-2 py-1 ${hit ? 'bg-[#16351f] text-[#9be7b0]' : 'bg-[#3a2412] text-[#f0d7a2]'}`}>
      {hit ? 'CACHE HIT' : 'CACHE BUST'} · {hash}
    </span>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 text-xs">
      <span className="text-[#7f8da3]">{label}</span>
      <span className="mono text-right">{value}</span>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#243041] bg-[#101722] p-3">
      <div className="text-xs text-[#7f8da3]">{label}</div>
      <div className="mono text-lg text-white">{value}</div>
    </div>
  )
}

function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  step?: number
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="border border-[#243041] bg-[#101722] p-2 text-xs block">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full"
      />
    </label>
  )
}

function BodyEditor({
  value,
  cutoff,
  onChange,
}: {
  value: string
  cutoff: number
  onChange: (value: string) => void
}) {
  return (
    <div className="flex-1 min-h-[480px] grid grid-rows-[auto_1fr] gap-2">
      <pre className="mono text-[11px] whitespace-pre-wrap max-h-40 overflow-auto border border-[#3a4d22] bg-[#142016] p-2">
        {value.slice(0, cutoff)}
        <span className="block my-1 text-[#f0d7a2]">──── отсечка body_in_prompt ({cutoff}) ────</span>
        <span className="text-[#8ea0b8]">{value.slice(cutoff)}</span>
      </pre>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mono min-h-[280px] bg-[#0c1016] border border-[#2b3a4d] p-2 text-xs"
      />
    </div>
  )
}
