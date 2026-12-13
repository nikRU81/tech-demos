import { tv } from '../game/platform'
import { environment, gameAsset } from '../game/environment'
import { useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BatteryCharging,
  Check,
  ChevronRight,
  CircleCheck,
  CircleGauge,
  Cloud,
  Gauge,
  Orbit,
  Play,
  Radio,
  RefreshCw,
  Rocket,
  Settings2,
  ShieldCheck,
  Thermometer,
  Wind,
  Waves,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { Switch } from '../components/ui/switch'
import { catalog, demo, ids, timecode } from '../game/catalog'
import { succeeded } from '../game/flight'
import type { Menu, Session } from '../game/session'
import { ModeToggle } from './Instruments'

type Props = { game: Session }
const headings: Record<Menu, string> = {
  pause: 'Пауза',
  abort: 'Завершить полёт?',
  check: 'Перед стартом',
  help: 'Управление',
  history: 'Журнал полётов',
  settings: 'Настройки',
  mission: 'Выбор миссии',
  systems: 'Бортовые системы',
  report: 'Результаты полёта',
}
const keyboard = [
  ['W / S', 'Добавить или убрать тягу'],
  ['A / D', 'Наклон ракеты, смещение ступени или крен Dragon'],
  ['Пробел', 'Выполнить команду на центральном экране'],
  ['P', 'Переключить автопилот'],
  ['B', 'Перейти к посадке или вернуться к кораблю'],
  ['C / M', 'Сменить камеру или открыть карту'],
  ['L', 'Включить обзор 360° с захватом мыши или выйти из него'],
  ['Колесо', 'Наклониться к приборам или отодвинуться'],
  ['F', 'Зафиксировать взгляд на пульте или снова осматриваться'],
  ['K', 'Сменить вид в кабине Crew Dragon'],
  ['O', 'Посмотреть на верхний пульт с четырьмя тумблерами'],
  ['R', 'Вернуть камеру в исходное положение'],
  ['T', 'Ускорить время до 2×, 4× или 8×'],
  ['Esc', 'Приостановить полёт'],
  ['N', 'Переключить освещение кабины'],
  ['H / V', 'Открыть справку или переключить звук'],
]
const gamepad = [
  ['× / OK', 'Выбор, старт и действия в полёте'],
  ['○ / Назад', 'Назад или пауза в полёте'],
  ['Левый стик', 'Наклон и тяга. До старта ← → ракета'],
  ['R2 / L2', 'Увеличить или уменьшить тягу'],
  ['Правый стик', 'Обзор. Нажмите R3 для сброса'],
  ['□ / L1', 'Сменить камеру или открыть карту'],
  ['△', 'Автопилот вкл. / выкл.'],
  ['R1', 'Скорость времени от 1× до 8×'],
  ['L3', 'Перейти к ступени или кораблю'],
  ['Тачпад', 'Верхний пульт в кабине'],
  ['Options', 'Пауза, настройки, задание и масштаб'],
  ['Create', 'Показать или скрыть эту справку'],
]
function Help({ game }: Props) {
  return (
    <>
      {tv ? (
        <p>
          Крестовина или левый стик выбирают пункт меню. Листайте справку вверх и вниз. До старта ↑
          переключает автопилот, ↓ открывает настройки. В полёте стрелки дублируют левый стик.
        </p>
      ) : (
        <p>
          Двигайте мышью по окну, чтобы осмотреть кабину. У края экрана можно обернуться. Подведите курсор к
          середине верхнего края, чтобы достать до тумблеров. На телефоне проведите пальцем. Двойное нажатие
          или R возвращает взгляд вперёд. В режиме 360° направьте точку в центре на кнопку и нажмите её левой
          кнопкой мыши. Если браузер не разрешит захват мыши, подведите курсор к краю окна для поворота и
          верните в центр для остановки. Выход из режима по L или Esc. На внешней камере и карте колёсико
          меняет масштаб.
        </p>
      )}{' '}
      <div className="help-note">
        <Gauge />
        <span>
          Вручную держите белые показания у бирюзовых меток. Ромб в окне показывает, куда сместить управление.
          {tv ? 'Отключите автопилот кнопкой △.' : 'Стрелки на клавиатуре дублируют кнопки на экране.'}
        </span>
      </div>
      <dl>
        {(tv ? gamepad : keyboard).map(([key, text]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <p>
        В режиме «Эксперт» следите за перегрузкой и временем подтверждения. При возвращении Falcon 9 автопилот
        берёт на себя второй объект. Переход на ступень открывает удалённую камеру.
      </p>
      {game.id === 'starship' && (
        <p>
          Для захвата держите смещение у нуля и тягу у цветной метки. После разделения камера перейдёт на
          Super Heavy. Второй ступенью в это время управляет автоматика. На орбите подтвердите выпуск
          спутников и сход с орбиты.
        </p>
      )}
      {game.crew && (
        <p>
          После отделения Dragon начните спуск {tv ? 'кнопкой ×' : 'пробелом'}. При входе держите крен у метки
          стрелками ← и →. На высоте 5,5 и 2 км подтвердите раскрытие парашютов{' '}
          {tv ? 'кнопкой ×' : 'пробелом'} или кнопкой на пульте. В режиме «Эксперт» на каждое подтверждение
          даётся 8 секунд. Автопилот выполнит все действия сам.
        </p>
      )}
      <button className="secondary" onClick={() => game.setMenu('history')}>
        Журнал полётов
        <ChevronRight />
      </button>
    </>
  )
}

function Settings({ game }: Props) {
  return (
    <>
      <div className="seg" role="group" aria-label="Сложность">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            aria-pressed={game.expert === value}
            disabled={!!game.flight}
            onClick={() => {
              game.expert = value
              game.audio.click()
              game.changed()
            }}
          >
            {value ? 'Эксперт' : 'Стандарт'}
          </button>
        ))}
      </div>
      <p>
        {game.expert
          ? 'Проверки до старта, порывы ветра, перегрузки и 10 секунд на разделение. Во время набора высоты следите за тягой.'
          : 'Больше времени на коррекцию курса и разделение. Предстартовые проверки выполнены автоматически.'}
        {game.flight && ' Сложность можно изменить перед следующим запуском.'}
      </p>
      <ModeToggle game={game} />
      {!tv && game.view === 'pilot' && (
        <label className="setting">
          Обзор движением мыши
          <Switch checked={game.mouseLook} onCheckedChange={() => game.command('head')} />
        </label>
      )}
      <label className="setting sensitivity">
        <span>
          Чувствительность обзора <output>{game.prefs.sensitivity}%</output>
          <small>{tv ? 'Правый стик' : 'Захват мыши и перетаскивание'}</small>
        </span>
        <input
          type="range"
          min="50"
          max="180"
          step="5"
          aria-label="Чувствительность обзора"
          value={game.prefs.sensitivity}
          onChange={(e) => game.settings('sensitivity', e.target.valueAsNumber)}
        />
      </label>
      <label className="setting">
        Освещение кабины
        <Switch checked={game.lights} onCheckedChange={() => game.command('lights')} />
      </label>
      <label className="setting">
        Звук и музыка
        <Switch checked={game.sound} onCheckedChange={() => game.command('audio')} />
      </label>
      {tv && (
        <label className="setting">
          ЦУП и комментатор
          <Switch checked={game.radio} onCheckedChange={() => game.toggleRadio()} />
        </label>
      )}
      {(
        [
          ['shake', 'Инерция камеры и вибрация'],
          ['tips', 'Подсказки на стекле'],
          ['quality', 'Высокое разрешение'],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className="setting">
          {label}
          <Switch checked={game.prefs[k]} onCheckedChange={(v) => game.settings(k, v)} />
        </label>
      ))}
      <button className="secondary" onClick={() => game.setMenu('help')}>
        Управление
        <ChevronRight />
      </button>
      <button className="secondary" onClick={() => game.setMenu('history')}>
        Журнал полётов
        <ChevronRight />
      </button>
    </>
  )
}

function Checklist({ game }: Props) {
  const tests = [
    [BatteryCharging, 'Бортовое питание', 'Сеть стабильна'],
    [Radio, 'Связь с ЦУП', 'Сигнал принят'],
    [
      Wind,
      game.crew ? 'Атмосфера кабины' : 'Состояние спутника',
      game.crew ? 'Давление в норме' : 'Системы в норме',
    ],
    [Orbit, 'Полётное задание', game.target + ' км · ' + game.mission.mission],
  ] as const
  const ready = game.checks.every(Boolean)
  const next = game.checks.findIndex((v) => !v)
  return (
    <>
      <div className="line">
        <b>
          {game.mission.name} · {game.mission.mission}
        </b>
        <span className="mint">{game.checks.filter(Boolean).length} / 4</span>
      </div>
      <p>
        {ready
          ? 'Все проверки пройдены. Включите автопилот или возьмите управление после отсчёта.'
          : 'Проверьте четыре системы перед началом отсчёта. Нажмите на подсвеченную строку.'}
      </p>
      <div className="check-list">
        {tests.map(([Icon, title, info], i) => (
          <button
            key={title}
            className={game.checks[i] ? 'ok' : next === i ? 'current' : ''}
            disabled={i !== next}
            onClick={() => {
              game.checks[i] = true
              game.audio.click()
              game.changed()
            }}
          >
            <Icon />
            <b>{title}</b>
            <span>{game.checks[i] ? info : next === i ? 'Проверить' : 'Ожидание'}</span>
            {game.checks[i] ? <Check /> : <ChevronRight />}
          </button>
        ))}
      </div>
      <ModeToggle game={game} />
      <div className="help-note">
        <CircleGauge />
        <span>
          После старта удерживайте тягу у бирюзовой метки с помощью ↑ и ↓. Наклон меняйте кнопками ← и →.
        </span>
      </div>
      <button className="launch" disabled={!ready && !game.automatic} onClick={() => game.command('start')}>
        <Rocket />
        Начать отсчёт
      </button>
    </>
  )
}

function MissionMenu({ game }: Props) {
  const m = game.mission
  const records = [demo, ...ids.map((id) => catalog[id])]
  return (
    <>
      {!game.flight && (
        <div className="mission-list">
          {records.map((item, i) => (
            <button
              key={item.mission}
              aria-pressed={m.mission === item.mission}
              onClick={() => {
                game.crewSelected = i === 0
                game.select(ids[Math.max(0, i - 1)])
                game.audio.click()
              }}
            >
              <img src={gameAsset('/scenery/' + item.site + '.webp')} alt="" />
              <span>
                <b>{item.name}</b>
                <small>
                  {item.mission} · {item.year}
                </small>
              </span>
              {m.mission === item.mission ? <CircleCheck /> : <ChevronRight />}
            </button>
          ))}
        </div>
      )}
      <div className="line">
        <b>
          {m.mission} · {m.year}
        </b>
        <span className="mint">{game.target} км</span>
      </div>
      <p>{m.story}</p>
      <div className="line">
        <span>{m.place}</span>
        <b>{m.pad}</b>
      </div>
      <p className="fine">
        {game.crew
          ? 'В основе панели три дисплея Crew Dragon. Панорамный обзор и пилотирование ракеты добавлены для игры.'
          : 'Это беспилотный запуск. Вы работаете за виртуальным пультом с видом от первого лица.'}{' '}
        Отсчёт, приборы и физика условные.
      </p>
      {!game.flight && game.crew && (
        <button className="secondary" onClick={() => game.command('return')}>
          Начать с орбиты <Waves />
        </button>
      )}
      <button
        className="launch"
        onClick={() => {
          game.camera('pilot')
          game.setMenu(null)
        }}
      >
        В кабину
        <ArrowRight />
      </button>
    </>
  )
}

function Systems({ game }: Props) {
  const s = game.flight
  const { temp, pressure, load: g, battery } = environment(s)
  const elapsed = Math.max(0, s?.time ?? 0)
  const state = s?.focus === 'booster' ? s.booster : s
  const samples = game.frames.filter((f) => f.time <= (s?.time ?? 0))
  const path = (fn: (f: (typeof samples)[number]) => number) =>
    samples
      .filter((_, i) => i % Math.max(1, Math.floor(samples.length / 200)) === 0)
      .map((f, i) =>
        [
          i ? 'L' : 'M',
          (400 * (f.time + 10)) / Math.max(10, elapsed + 10),
          94 - Math.min(fn(f), 1) * 88,
        ].join(' '),
      )
      .join(' ')
  const signals = [
    [Activity, 'Перегрузка', g.toFixed(2) + ' g'],
    [BatteryCharging, 'Заряд', battery.toFixed(1) + ' %'],
    [Thermometer, game.crew ? 'Кабина' : 'Отсек', temp.toFixed(1) + ' °C'],
    [Wind, game.crew ? 'Давление' : 'Связь', game.crew ? pressure.toFixed(1) + ' кПа' : 'Стабильна'],
    s?.dragon
      ? ([Gauge, 'Крен', Math.round(s.angle) + '°'] as const)
      : ([Gauge, 'Тяга', Math.round((state?.throttle ?? 0) * 100) + ' %'] as const),
    s?.dragon
      ? ([ShieldCheck, 'Нагрев щита', Math.round(s.dragon.heat * 100) + ' %'] as const)
      : ([Cloud, 'Топливо', Math.round((state?.fuel ?? 1) * 100) + ' %'] as const),
  ] as const
  return (
    <>
      <div className="line">
        <b>{game.mission.mission}</b>
        <span className="mint">{s ? timecode(game.missionTime) : 'ПЕРЕД СТАРТОМ'}</span>
      </div>
      <div className="signals">
        {signals.map(([Icon, name, value]) => (
          <div key={name}>
            <Icon />
            <span>{name}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {s && (
        <>
          <div className="line">
            <span className="mint">Высота корабля</span>
            <span className="coral">Перегрузка</span>
          </div>
          <svg viewBox="0 0 400 100" className="chart">
            {[6, 28, 50, 72, 94].map((y) => (
              <path key={y} d={'M0 ' + y + 'h400'} stroke="#1b364c" />
            ))}
            <path
              d={path((f) => f.altitude / f.targetAltitude)}
              fill="none"
              stroke="#55ffdf"
              strokeWidth="1.8"
            />
            <path d={path((f) => f.loadG / 6)} fill="none" stroke="#ff78a7" strokeWidth="1.8" />
          </svg>
        </>
      )}
      <p className="fine">
        Это показания игровой модели. Параметры среды и заряда имитируются для атмосферы полёта.
      </p>
      <button
        className="secondary"
        onClick={() => {
          game.camera('map')
          game.setMenu(null)
        }}
      >
        Карта орбиты
        <Orbit />
      </button>
    </>
  )
}

function Report({ game }: Props) {
  const s = game.flight!
  const ok = succeeded(s.phase)
  const afloat = s.phase === 'splashdown'
  return (
    <>
      <div className="report-stats">
        <span>
          {s.starship ? (
            <>
              Starlink V3<b>{s.starship.released} / 26</b>
            </>
          ) : afloat ? (
            <>
              Касание<b>{s.dragon!.touchdownSpeed.toFixed(1).replace('.', ',')} м/с</b>
            </>
          ) : (
            <>
              Высота<b>{Math.round(s.altitude)} км</b>
            </>
          )}
        </span>
        <span>
          Пик нагрузки<b>{s.maxG.toFixed(1)} g</b>
        </span>
        <span>
          Точность<b>{Math.round(s.accuracy * 100)}%</b>
        </span>
      </div>
      <p className={ok ? 'mint' : 'coral'}>
        {ok
          ? s.starship
            ? 'Обе ступени захвачены. Все 26 спутников выведены на орбиту.'
            : afloat
              ? 'Crew Dragon приводнился у побережья Флориды. Экипаж вернулся на Землю.'
              : 'Аппарат отделён на целевой орбите.'
          : s.reason}
      </p>
      {s.starship && (
        <div className="catch-summary">
          <span>
            Super Heavy
            <b className={s.booster.status === 'landed' ? 'mint' : 'coral'}>
              {s.booster.status === 'landed'
                ? 'Захвачен'
                : s.booster.status === 'lost'
                  ? 'Потерян'
                  : 'Нет захвата'}
            </b>
          </span>
          <span>
            Starship
            <b className={s.starship.shipCaught ? 'mint' : 'coral'}>
              {s.starship.shipCaught ? 'Захвачен' : 'Нет захвата'}
            </b>
          </span>
        </div>
      )}
      {s.id === 'falcon' && s.booster.status !== 'none' && (
        <p>
          {s.booster.status === 'landed'
            ? 'Первая ступень совершила мягкую посадку.'
            : s.booster.status === 'lost'
              ? 'Посадить первую ступень не удалось.'
              : 'Ступень осталась на носителе.'}
        </p>
      )}
      <div className="events">
        {s.events.map((e, i) => (
          <div key={i}>
            <time>{timecode(e.time)}</time>
            <span>{e.text}</span>
          </div>
        ))}
      </div>
      {ok && (
        <button className="launch" onClick={() => game.command('observe')}>
          {s.starship ? (
            <>Осмотреть башню</>
          ) : afloat ? (
            <>
              <Waves />
              Осмотреться на воде
            </>
          ) : (
            <>
              <Orbit />
              Остаться на орбите
            </>
          )}
        </button>
      )}
      <button className={ok ? 'secondary' : 'launch'} onClick={() => game.command('replay')}>
        <Play />
        Смотреть повтор
      </button>
      <div className="row-actions">
        <button className="secondary" onClick={() => game.command('home')}>
          <ArrowLeft />К выбору
        </button>
        <button className="secondary" onClick={() => game.command('retry')}>
          Ещё раз
          <RefreshCw />
        </button>
      </div>
    </>
  )
}

function History({ game }: Props) {
  const [detail, show] = useState<number | null>(null)
  return (
    <>
      {!game.history.length && (
        <p>
          После первого полёта здесь появятся его результат и запись событий. Журнал хранится{' '}
          {tv ? 'на этом телевизоре' : 'в этом браузере'}.
        </p>
      )}
      {game.history.map((item, i) => (
        <section className="history" key={item.date}>
          <button onClick={() => show(i === detail ? null : i)} aria-expanded={i === detail}>
            <span>
              <b>{item.crew ? 'Crew Dragon' : catalog[item.id].mission}</b>
              <small>
                {new Date(item.date).toLocaleString('ru-RU')} ·{' '}
                {item.standalone ? 'С орбиты' : item.expert ? 'Эксперт' : 'Стандарт'}
              </small>
            </span>
            <span className={succeeded(item.phase) ? 'mint' : 'coral'}>
              {item.id === 'starship'
                ? (item.phase === 'caught'
                    ? '2 захвата'
                    : item.phase === 'partial' || item.booster === 'landed'
                      ? '1 захват'
                      : 'Без захвата') +
                  ' · ' +
                  item.released +
                  '/26'
                : item.phase === 'splashdown'
                  ? 'На воде'
                  : item.phase === 'deployed'
                    ? 'На орбите'
                    : 'Неудача'}
            </span>
            <ChevronRight />
          </button>
          {detail === i && (
            <div className="events">
              {item.events.map((e, j) => (
                <div key={j}>
                  <time>{timecode(e.time)}</time>
                  {e.text}
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  )
}

export function Menus({ game }: Props) {
  const menu = game.menu,
    s = game.flight
  const close = () =>
    game.setMenu(menu === 'report' ? null : s?.done && !game.playback && !game.observing ? 'report' : null)
  return (
    <Dialog
      open={!!menu}
      onOpenChange={(open) => {
        if (!open) {
          if (menu === 'report') game.command('home')
          else close()
        }
      }}
    >
      {menu && (
        <DialogContent
          className="dialog"
          showCloseButton={menu !== 'report'}
          onEscapeKeyDown={(e) => {
            if (menu === 'report') e.preventDefault()
          }}
          onPointerDownOutside={(e) => {
            if (menu === 'report') e.preventDefault()
          }}
        >
          <DialogDescription className="label">
            {game.mission.name} · {game.mission.mission} · {game.expert ? 'Эксперт' : 'Стандарт'}
          </DialogDescription>
          <DialogTitle>
            {menu === 'report'
              ? s && succeeded(s.phase)
                ? s.starship
                  ? 'Двойной захват'
                  : 'Миссия выполнена'
                : s?.phase === 'partial'
                  ? 'Частичный успех'
                  : 'Полёт прерван'
              : menu === 'mission' && s
                ? 'Задание'
                : headings[menu]}
          </DialogTitle>
          {menu === 'pause' && (
            <>
              <button className="launch" onClick={close}>
                <Play />
                Продолжить
              </button>
              {tv && (
                <>
                  {' '}
                  <button className="secondary" onClick={() => game.setMenu('mission')}>
                    Задание
                  </button>
                  {game.crew && !s && (
                    <button className="secondary" onClick={() => game.command('return')}>
                      Начать спуск с орбиты
                    </button>
                  )}
                  {game.crew && s?.focus !== 'booster' && (
                    <button
                      className="secondary"
                      onClick={() => {
                        game.setMenu(null)
                        game.command('seat')
                      }}
                    >
                      Сменить место в кабине
                    </button>
                  )}
                  {[-1, 1].map((dir) => (
                    <button
                      key={dir}
                      className="secondary"
                      onClick={() => {
                        const pilot = game.view === 'pilot'
                        const zoom = Math.max(
                          pilot ? 0.86 : 0.62,
                          Math.min(
                            pilot ? 1.32 : game.view === 'map' ? 1.48 : 3.2,
                            game.look.zoom * (dir > 0 ? 1.2 : 1 / 1.2),
                          ),
                        )
                        game.lookAt(game.look.x, game.look.y, zoom)
                        game.setMenu(null)
                      }}
                    >
                      {dir > 0 ? 'Приблизить' : 'Отдалить'}
                    </button>
                  ))}
                </>
              )}
              <button className="secondary" onClick={() => game.setMenu('help')}>
                Управление
                <ChevronRight />
              </button>
              <button className="secondary" onClick={() => game.setMenu('systems')}>
                Приборы
                <BarChart3 />
              </button>
              <button className="secondary" onClick={() => game.setMenu('settings')}>
                Настройки
                <Settings2 />
              </button>
              <button className="secondary" onClick={() => game.setMenu('history')}>
                Журнал полётов
                <ChevronRight />
              </button>
              {tv && !s && (
                <button className="secondary" id="tv-exit">
                  Выйти из игры
                </button>
              )}
              {s && (
                <button
                  className="secondary"
                  onClick={() =>
                    game.observing
                      ? game.command('action')
                      : game.playback
                        ? game.command('endReplay')
                        : game.setMenu('abort')
                  }
                >
                  {game.playback || game.observing ? 'К итогам' : 'Завершить полёт'}
                  <ShieldCheck />
                </button>
              )}
            </>
          )}
          {menu === 'abort' && (
            <>
              <p>Текущий полёт не попадёт в журнал.</p>
              <button className="launch" onClick={close}>
                Продолжить полёт
              </button>
              <button className="secondary" onClick={() => game.command('home')}>
                Вернуться к выбору носителя
              </button>
            </>
          )}
          {menu === 'check' && <Checklist game={game} />}
          {menu === 'mission' && <MissionMenu game={game} />}
          {menu === 'systems' && <Systems game={game} />}
          {menu === 'help' && <Help game={game} />}
          {menu === 'settings' && <Settings game={game} />}
          {menu === 'history' && <History game={game} />}
          {menu === 'report' && <Report game={game} />}
          {menu !== 'report' &&
            menu !== 'check' &&
            menu !== 'mission' &&
            menu !== 'pause' &&
            menu !== 'abort' && (
              <button className="back" onClick={close}>
                <ArrowLeft />
                {s ? 'Продолжить' : 'Назад'}
              </button>
            )}
        </DialogContent>
      )}
    </Dialog>
  )
}
