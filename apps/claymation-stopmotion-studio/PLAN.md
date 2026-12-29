# PLAN — Студия пластилиновой анимации

Браузерная студия собирает пластилиновые декорации, объёмные титры и персонажа из SDF-форм библиотеки `claymation` 1.5.0, ставит позы на шкалу стоп-моушн и выгружает GLB. Модули `src/engine/` не зависят от React и DOM, поэтому их можно перенести в `3d-studio/packages/engine`.

## Цель

Однопользовательская студия: три готовые сцены, живая лепка деталей, покадровая шкала 8 / 12 / 24 кадра в секунду, снимок PNG и экспорт GLB.

## Границы MVP

Входит:
1. Три сцены в один клик: настольная декорация, объёмные 3D-титры, пластилиновый персонаж.
2. Добавление, выбор, сдвиг, масштаб, сжатие, перекраска и удаление деталей.
3. Ползунки отпечатков пальцев, шероховатости, мягкости сопряжения SDF и пресеты студийного света.
4. Ключевые позы, протяжка шкалы, пуск и пауза, дрожание поверхности между кадрами.
5. Экспорт `.glb` через `claymation/export` и снимок PNG с холста.

Вне рамок: сервер, совместная работа, импорт чужих мешей, видеофайл, риггинг скелета.

## Источник

Пакет [`claymation`](https://github.com/fournarin/claymation) 1.5.0, MIT. Пиры: `three` `>=0.162.0`. Проверенные входы пакета: `claymation`, `claymation/kit`, `claymation/text`, `claymation/post`, `claymation/stage`, `claymation/export`, `claymation/mount`.

Студия берёт `piece`, `sd`, `op`, `clay`, `claySet`, `Clock`, `boil`, `text`, `clayLens`, `toGLB`. Свет 1.5.0: `studio`, `morning`, `golden`, `overcast`, `rainy`, `night`.

## Связь со студией

- `studio`: `3d-studio`
- `targetShowcases`: `["3d-studio/showcases/stage", "3d-studio/showcases/blank"]`
- `relation`: `feeds-engine`
- `portableModules`: `["apps/claymation-stopmotion-studio/src/engine/clayScene.ts", "apps/claymation-stopmotion-studio/src/engine/stopMotionTimeline.ts", "apps/claymation-stopmotion-studio/src/engine/glbExport.ts"]`
- `promotionNotes`: Procedural SDF clay geometry, stop-motion frame-stepped animation controller, and GLB export pipeline designed with zero React/DOM coupling so they can be promoted directly into `3d-studio/packages/engine` and mounted as a tactile stop-motion stage mode in `3d-studio/showcases/stage`.
- `commercialIdea`: Браузерная студия для быстрого производства пластилиновых 3D-титров, стоп-моушн заставок и интерактивных сцен для бренд-студий, маркетинга и продакшна без 3D-художников и рендер-ферм.

## Форма данных

`StudioDocument` хранит идентификатор сцены, список деталей, выбранную деталь, материал глины, коэффициент сопряжения, свет, текст титров и шкалу поз. Недопустимое состояние не собирается из разрозненных флагов.

```
пресет / инспектор / шкала → StudioDocument
        ↓
createClayRuntime(canvas) читает снимок документа
        ↓
clayScene лепит SDF, stopMotionTimeline ставит позу кадра
        ↓
PNG с canvas, GLB из toGLB
```

Организация: реестр пресетов, типизированный документ, конечный автомат шкалы (`idle` / `playing` / `scrubbing`).

## Стек

- Vite + React + TypeScript: официальный каркас `bunx create-vite`.
- `claymation@1.5.0` + `three`: SDF-глина, сцена, линза, GLB.
- Tailwind CSS: тёмная панель студии.
- Bun: установка и `bun test`.

## Задачи

1. Каркас приложения, `bunfig.toml`, `vercel.json`.
2. Чистые модули `src/engine/` по проверенным экспортам пакета.
3. Русский UI: вьюпорт, пресеты, инспектор, шкала, экспорт.
4. Юнит-тесты шкалы и документа, сборка, кадры и видео.

## Проверка

- `bun test` покрывает шкалу, документ и имена файлов экспорта.
- `bun run build` и `tsc --noEmit` без ошибок.
- Headless Chromium открывает три сцены, холст не пустой, консоль без ошибок.
