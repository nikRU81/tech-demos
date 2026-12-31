# PLAN — Живая карта космодрома

Браузерная живая карта вымышленного ракетного космодрома. Базовые кадры рисует воспроизводимый скрипт. Детерминированные стадии Agent Sprite Forge (ASF 1.2.1, MIT, коммит `b04eff2879d7197150dc0cc62ced638d3f0ddeb8`) режут листы, собирают восемь направлений, дыхание покоя, карты высоты и нормалей и обломки. Сцена рисуется в WebGL: параллакс, попиксельный свет по глубине и нормалям, частицы, персонаж и пуск ракеты.

## Цель

Однопользовательская карта: ходьба в восьми направлениях, сутки и прожекторы площадок, частицы ветра, воды и пара, пуск по щелчку площадки и панель стадий конвейера с миниатюрами.

## Границы MVP

Входит:
1. Слои фона, рельефа, воды, площадок и переднего плана с картами глубины и нормалей.
2. Ползунок суток, движущееся солнце, прожекторы площадок, вспышка пуска в модели света.
3. Частицы пыли, флагов, бликов воды и пара площадки.
4. Персонаж: WASD, стрелки, щелчок для хода, покой с дыханием.
5. Пуск: покадровая анимация зажигания, отрыва и факела, тряска камеры, вспышка. Разрушаемый бак распадается на обломки ASF.
6. Панель «Конвейер» со стадиями текущего набора ассетов.
7. Один игровой цикл с фиксированным шагом, счётчик кадров, статистика атласа.

Вне рамок: сервер, сеть, звук, редактор карт, генерация картинок моделью, экспорт в Godot или Tiled.

## Источник ассетов

`generate2dmedia route_media.py resolve --kind image` в этой среде печатает `no-route`. Базовые кадры поэтому процедурные, `art_source: code`. Дальше работают только детерминированные стадии ASF на numpy и Pillow:

| Стадия | Инструмент ASF |
|---|---|
| Базовый кадр | `pipeline/draw_base.py`, затем контактные листы |
| Нарезка | `generate2dsprite/scripts/assemble_frames.py` и `generate2dsprite.py process` |
| Восемь направлений | `eight_ways.py show`, кадры из `plans_of`, зеркало `in_mirror` |
| Покой | `eight_ways.breathing` и `video2dsprite/scripts/pixel_motion.py breath` |
| Слои, глубина, нормали | `hd2d_pictures.height_map` и `normals_of_height` |
| Обломки | `solid_forms.bare`, `chunks_of`, `solid_forms.py break` |

Повтор: `python3 apps/sprite-forge-living-map/pipeline/run.py`. Скрипт пишет `public/assets/` и `pipeline/manifest.json`.

## Связь со студией

- `studio`: `3d-studio`
- `secondaryStudios`: `[]`
- `targetShowcases`: `[]` (ближайший существующий: `3d-studio/showcases/starship`)
- `relation`: `new-showcase`
- `portableModules`: `src/engine/atlas.ts`, `src/engine/actor.ts`, `src/engine/lighting.ts`, `src/engine/particles.ts`, `src/engine/loop.ts`
- `promotionNotes`: engine can become a 2D living-map/sprite showcase in 3d-studio next to `starship`, reusing its rocket theme.
- `commercialIdea`: a service that turns one brand/key-art image into an animated interactive web scene (product launches, landing pages, event maps) as a single HTML file.

## Форма данных

`World` хранит время, долю суток, актёра, пуски площадок, обломки, частицы и камеру. Недопустимое состояние не собирается из отдельных флагов.

```
ввод → World
        ↓
stepWorld(world, input, dt) на шаге 1/60 с
        ↓
свет: солнце из суток, прожекторы, вспышка
        ↓
WebGL: слой = альбедо × (ambient + N·L) с параллаксом по глубине
```

Организация: конечный автомат актёра (`idle` | `walk`), автомат пуска (`ready` | `ignition` | `liftoff` | `spent`), реестр из восьми направлений, системы частиц по виду.

## Стек

- Vite + React + TypeScript: каркас как у соседних приложений в `apps/`.
- WebGL2: свой компоновщик слоёв, параллакс и попиксельный свет по картам глубины и нормалей.
- Tailwind CSS и несколько компонентов shadcn/ui: панель и ползунок.
- Bun: установка и `bun test`.
- Python 3, numpy, Pillow, scipy: конвейер ASF.

`vite.config.ts` не задаёт `base: "/"`. Портал передаёт `--base /sprite-forge-living-map/`. Пути ассетов идут от `import.meta.env.BASE_URL`.

## Задачи

1. План, `bunfig.toml`, каркас, `vercel.json`.
2. Конвейер и закоммиченные ассеты.
3. Модули `src/engine/` без DOM.
4. Русский интерфейс: карта, сутки, пуск, панель конвейера, счётчики.
5. Тесты автомата, света, цикла и атласа. Сборка портала. Кадр и видео.

## Проверка

- `python3 pipeline/run.py` повторно собирает те же стадии и пишет манифест.
- `bun test` покрывает направление, шаг цикла, вектор солнца и разбор атласа.
- `bun run build` и проверка типов без ошибок.
- `npm run build:portal` из корня репозитория собирает `dist/sprite-forge-living-map/`.
- Страница открывается по `/sprite-forge-living-map/`: ходьба, смена света, пуск.
