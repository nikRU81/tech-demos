import { tv } from '../game/platform'
import { lookState } from '../game/look'
import { gameAsset } from '../game/environment'
import { useEffect, useState } from 'react'
import {
  AudioLines,
  BookOpen,
  Camera,
  Scan,
  PanelsTopLeft,
  ChevronsRight,
  Crosshair,
  Expand,
  Gauge,
  Keyboard,
  LogOut,
  Map,
  Minimize,
  Mouse,
  Move,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { Session } from '../game/session'
import { height, timecode, viewNames } from '../game/catalog'
import { guidance } from '../game/flight'
import { ModeToggle } from './Instruments'
import { StarshipHud } from './StarshipHud'

type Props = { game: Session }

function FullScreen({ game }: Props) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  if (!document.fullscreenEnabled) return null
  return (
    <button
      aria-label={full ? 'Выйти из полноэкранного режима' : 'На весь экран'}
      title={full ? 'Свернуть' : 'На весь экран'}
      onClick={async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        } catch {
          game.toast('Браузер заблокировал полноэкранный режим')
        }
      }}
    >
      {full ? <Minimize /> : <Expand />}
    </button>
  )
}

function Hud({ game }: Props) {
  const s = game.flight!
  const returning = s.focus === 'booster'
  const state = returning ? s.booster : s
  const [alt, unit] = height(state.altitude)
  const hint = guidance(s)
  const x = returning ? -stateOffset(s.booster.offset) : stateOffset((s.targetAngle - s.angle) / 22)
  const y = stateOffset((state.throttle - state.targetThrottle) * 2.6)
  function stateOffset(v: number) {
    return Math.min(1, Math.max(-1, v)) * 73
  }

  return (
    <>
      {s.starship && game.view !== 'pilot' ? (
        <StarshipHud game={game} />
      ) : (
        <>
          <div className="hud-stats">
            <span>
              Высота{' '}
              <b>
                {alt} {unit}
              </b>
            </span>
            <span>
              {returning || s.phase === 'main' || s.phase === 'drogue' ? 'Снижение' : 'Скорость'}{' '}
              <b>
                {s.phase === 'main' ? state.speed.toFixed(1).replace('.', ',') : Math.round(state.speed)} м/с
              </b>
            </span>
            <span>
              {s.dragon ? (
                <>
                  Нагрев <b>{Math.round(s.dragon.heat * 100)}%</b>
                </>
              ) : (
                <>
                  Топливо <b>{Math.round(state.fuel * 100)}%</b>
                </>
              )}
            </span>
            <span>
              Нагрузка <b>{s.loadG.toFixed(1)} g</b>
            </span>
          </div>
          {s.phase === 'countdown' && (
            <div className="countdown">
              <small>ДО СТАРТА</small>
              <span key={Math.ceil(-s.time)}>{Math.ceil(-s.time)}</span>
            </div>
          )}
          {game.view === 'pilot' &&
            !game.inModule &&
            s.phase !== 'countdown' &&
            s.phase !== 'failed' &&
            (!s.dragon || (s.phase === 'entry' && !hint.action)) &&
            !s.done && (
              <>
                <svg className="reticle" viewBox="-180 -100 360 200">
                  {Array.from({ length: 9 }, (_, i) => (
                    <path
                      key={i}
                      d={
                        'M-155 ' +
                        (i - 4) * 16 +
                        ' h' +
                        (i % 2 === 0 ? 14 : 7) +
                        ' M155 ' +
                        (i - 4) * 16 +
                        ' h-' +
                        (i % 2 === 0 ? 14 : 7)
                      }
                    />
                  ))}
                  <g
                    transform={
                      'rotate(' + (returning ? s.booster.offset * 10 : s.angle - s.targetAngle) + ')'
                    }
                  >
                    <path d="M-83 0h44l7 6H-15M15 6h17l7-6h44M0 -9V0" strokeWidth="2" />
                    <circle r="3" fill="white" />
                  </g>
                  {game.prefs.tips && (
                    <path
                      d="M0 -11L11 0L0 11L-11 0Z"
                      stroke="#61ffed"
                      strokeWidth="2.25"
                      transform={'translate(' + x + ' ' + y + ')'}
                    />
                  )}
                </svg>
              </>
            )}
          {hint.warning && (
            <div className="attention">
              <Gauge />
              {hint.title} · {hint.detail}
            </div>
          )}
          <div className="flight-options">
            {!game.playback && !s.done && <ModeToggle game={game} />}
            {s.booster.status === 'returning' && !game.playback && (
              <button className="focus" onClick={() => game.command('focus')}>
                <kbd>{tv ? 'L3' : 'B'}</kbd>
                {returning ? 'Корабль' : 'Посадить ступень'}
              </button>
            )}
            {!game.observing && !s.dragon && !s.starship && s.booster.status === 'landed' && (
              <span className="landed">Ступень на площадке</span>
            )}
            {!game.observing && !s.dragon && !s.starship && s.booster.status === 'lost' && (
              <span className="landed caution">Ступень потеряна</span>
            )}
          </div>
        </>
      )}
      {game.playback && (
        <div className="replay">
          <button title="Пауза повтора" aria-label="Пауза повтора" onClick={() => game.command('action')}>
            {game.speed ? <Pause /> : <Play />}
          </button>
          <input
            type="range"
            min={game.startTime}
            max={game.duration}
            step={0.1}
            value={s.time}
            aria-label="Время повтора"
            onChange={(e) => {
              game.seek(e.target.valueAsNumber)
              game.changed()
            }}
          />
          <button title="Завершить повтор" onClick={() => game.command('endReplay')}>
            <LogOut />К итогам
          </button>
        </div>
      )}
    </>
  )
}

export function Overlay({ game, onCapture }: Props & { onCapture: () => void }) {
  const s = game.flight
  const m = game.mission
  const pilot = game.view === 'pilot',
    map = game.view === 'map'
  const look = lookState(game.look) > 0
  return (
    <>
      <header>
        <div className="wordmark">
          <img src={gameAsset('/mark.svg')} alt="" />
          <span>Орбита</span>
        </div>
        <div className="status">
          <i className="led" />
          {game.playback
            ? 'ПОВТОР' + (s?.starship ? ' · ' + timecode(game.missionTime) : '')
            : s
              ? timecode(game.missionTime)
              : 'НА СТАРТЕ'}
        </div>
        <nav className="utility" aria-label="Меню">
          {pilot && (
            <button
              className="capture-control"
              aria-pressed={game.captured || game.edgeLook}
              aria-label="Обзор 360 градусов"
              title={game.edgeLook ? 'Выйти из обзора у краёв окна · L' : 'Обзор 360° · L'}
              onClick={onCapture}
            >
              <Scan />
            </button>
          )}
          {pilot && (
            <button
              className="mouse-control"
              aria-pressed={game.mouseLook}
              aria-label={game.mouseLook ? 'Зафиксировать взгляд' : 'Включить обзор мышью'}
              title={game.mouseLook ? 'Зафиксировать взгляд · F' : 'Обзор мышью · F'}
              onClick={() => game.command('head')}
            >
              <Mouse />
            </button>
          )}
          <button
            className={game.sound ? 'on' : ''}
            aria-label={game.sound ? 'Отключить звук' : 'Включить звук'}
            title="Звук · V"
            onClick={() => game.command('audio')}
          >
            {game.sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="open-history"
            aria-label="Журнал полётов"
            title="Журнал полётов"
            onClick={() => game.setMenu('history')}
          >
            <BookOpen />
          </button>
          <button aria-label="Управление" title="Управление · H" onClick={() => game.setMenu('help')}>
            <Keyboard />
          </button>
          <button aria-label="Настройки" title="Настройки" onClick={() => game.setMenu('settings')}>
            <Settings2 />
          </button>
          <FullScreen game={game} />
          {s && (
            <button aria-label="Пауза" title="Пауза · Esc" onClick={() => game.command('pause')}>
              <Pause />
            </button>
          )}
        </nav>
      </header>
      <div className="views">
        <button className="cam" title="Сменить камеру · C" onClick={() => game.command('camera')}>
          <Camera />
          <span>
            {game.inModule ? 'Модуль' : s?.focus === 'booster' && pilot ? 'Ступень' : viewNames[game.view]}
          </span>
          <kbd>{tv ? '□' : 'C'}</kbd>
        </button>
        {game.crew && pilot && s?.focus !== 'booster' && (
          <button
            className="seat-view"
            aria-label={game.inModule ? 'Панорамный вид' : 'Пульт Crew Dragon'}
            title="Вид из модуля · K"
            onClick={() => game.command('seat')}
          >
            <PanelsTopLeft />
            <span>{game.inModule ? 'Панорама' : 'Пульт Crew Dragon'}</span>
            <kbd>{tv ? 'Options' : 'K'}</kbd>
          </button>
        )}
        <button
          className={map ? 'on' : ''}
          aria-label={map ? 'Закрыть карту' : 'Карта орбиты'}
          title="Карта орбиты · M"
          onClick={() => game.command('map')}
        >
          <Map />
        </button>
        {s && (
          <button className="rate" title="Ускорить время · T" onClick={() => game.command('speed')}>
            <ChevronsRight />
            {game.speed}×
          </button>
        )}
        {look && (
          <button
            aria-label="Сбросить обзор"
            title="Сбросить обзор · R"
            onClick={() => game.command('resetLook')}
          >
            <RotateCcw />
            {pilot && <span>К пульту</span>}
          </button>
        )}
        {!pilot && (
          <button title="В кабину" onClick={() => game.camera('pilot')}>
            <Crosshair />В кабину
          </button>
        )}
      </div>
      {game.captured && <i className="gaze-dot" aria-hidden="true" />}
      {!s && game.prefs.tips && !game.inModule && !game.captured && (
        <span className="look-hint">
          {tv ? (
            game.id === 'falcon' ? (
              '← Starship　 ↑ Автопилот　 ↓ Настройки'
            ) : game.id === 'starship' ? (
              '↑ / △ Автопилот　 □ Камера　 ↓ Настройки'
            ) : (
              'Правый стик · обзор　 R3 · сброс　 Create · управление'
            )
          ) : (
            <>
              {' '}
              <Mouse className="mouse" />
              <Move className="move" />
              <span className="desktop-hint">
                {pilot
                  ? game.mouseLook
                    ? game.edgeLook
                      ? 'Обзор у краёв окна'
                      : look
                        ? 'К пульту · R'
                        : 'Двигайте мышью для обзора'
                    : 'Обзор мышью · F'
                  : 'Потяните для вращения'}
              </span>
              {pilot && game.mouseLook && (
                <button
                  className="try-capture"
                  onClick={() => {
                    game.command('resetLook')
                    onCapture()
                  }}
                  aria-label={game.edgeLook ? 'Выйти из кругового обзора' : 'Включить круговой обзор'}
                  title={
                    game.edgeLook ? 'Выйти из кругового обзора' : 'Включить круговой обзор с захватом мыши'
                  }
                >
                  {game.edgeLook ? 'Выход' : '360°'} <kbd>L</kbd>
                </button>
              )}
              <span className="touch-hint">{look ? 'Двойной тап для возврата' : 'Потяните для обзора'}</span>
            </>
          )}
        </span>
      )}
      {map && (
        <div className="map-key">
          <span>
            <i className="led" />
            {m.place}
          </span>
          {s && (
            <span data-selected={s.focus === 'ship'}>
              <i className="led pink" />
              {s?.starship ? 'Starship' : game.crew ? 'Корабль' : game.observing ? 'Спутник' : 'Носитель'}
            </span>
          )}
          {s && (s.booster.status === 'returning' || s.focus === 'booster') && (
            <span data-selected={s.focus === 'booster'}>
              <i className="led amber" />
              Ступень 1
            </span>
          )}
          {s?.dragon ? (
            <span>
              <i className="led amber" />
              Приводнение
            </span>
          ) : (
            <span>Цель {game.target} км</span>
          )}
        </div>
      )}
      {s && <Hud game={game} />}
      {game.notice && (
        <div className="notice">
          <AudioLines />
          {game.notice}
        </div>
      )}
    </>
  )
}
