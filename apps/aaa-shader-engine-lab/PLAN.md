# PLAN — Лаборатория шейдерного движка

Инженер открывает в браузере две процедурные 3D-сцены, крутит таймлайн и смотрит живые проходы шейдера без сторонней 3D-библиотеки.

## Цель

Однопользовательский WebGL2-вьюер: контракт `mount(canvas, options)`, детерминированные часы, свободная камера и режимы отладки проходов.

## Границы MVP

Входит:
1. Сцена «Хронометр»: процедурная зубчатая передача, баланс, спираль, рубиновые камни, мосты, винты, кинематика спуска.
2. Сцена «Орбитальная верфь»: кольца корпуса, шестигранная теплозащита, ферма, солнечное крыло, манипулятор, лимб Земли, звёздное поле.
3. Таймлайн, свободная камера, переключение сцен, полный экран, статистика кадра, URL `?scene=&t=&mode=`.
4. Режимы `Финал`, `Сетка`, `Только свет`, `Нормали`, `Глубина`, `Материалы` и шторка сравнения с финалом.
5. Инспектор: азимут и высота ключа, экспозиция, масштаб шероховатости, скорость анимации.

Вне рамок: WebGPU, предрасчитанные бинарные атласы исходного репозитория, импорт внешних мешей, сервер.

## Источник

Архитектура взята из [poteto/grok-5-aaa-experiments](https://github.com/poteto/grok-5-aaa-experiments) (MIT): `mount(canvas, options)`, часы кадра, свободная камера, режимы `wireframe`, `lighting`, `normals`, `depth`. Тяжёлые бинарные данные не копируются. Геометрия и свет считаются процедурно.

## Связь со студией

- `studio`: `3d-studio`
- `secondaryStudios`: `[]`
- `targetShowcases`: `["3d-studio/showcases/stage", "3d-studio/showcases/starship"]`
- `relation`: `feeds-engine`
- `portableModules`:
  - `apps/aaa-shader-engine-lab/src/engine/math.ts`
  - `apps/aaa-shader-engine-lab/src/engine/mesh.ts`
  - `apps/aaa-shader-engine-lab/src/engine/gl.ts`
  - `apps/aaa-shader-engine-lab/src/engine/clock.ts`
  - `apps/aaa-shader-engine-lab/src/engine/camera.ts`
  - `apps/aaa-shader-engine-lab/src/engine/view-modes.ts`
  - `apps/aaa-shader-engine-lab/src/engine/query.ts`
  - `apps/aaa-shader-engine-lab/src/engine/shaders.ts`
  - `apps/aaa-shader-engine-lab/src/engine/renderer.ts`
  - `apps/aaa-shader-engine-lab/src/engine/host.ts`
  - `apps/aaa-shader-engine-lab/src/engine/types.ts`
- `promotionNotes`: brings `poteto/grok-5-aaa-experiments`'s `mount(canvas, options)` host contract, deterministic frame-stepping clock, free-camera rig, and live debug view modes (`wireframe`, `lighting`, `normals`, `depth`) into `3d-studio` (`showcases/stage` and `showcases/starship`) with zero 3D library overhead.
- `commercialIdea`: лёгкий браузерный 3D-вьюер без тяжёлых движков для интерактивных продуктовых сцен (часы, техника, аэрокосмос) с инспектором освещения, сечений и материалов и мгновенной загрузкой по ссылке.

## Форма данных

`ViewerQuery` хранит `scene`, `t` и `mode`. `ClockState` хранит время, длительность, fps и флаг хода. `CameraPose` хранит позицию, цель и `fovY`. `EngineUniforms` хранит свет, экспозицию, шероховатость и скорость. `ViewMode` — закрытый союз. `SceneId` — закрытый союз. Сцена отдаёт список `DrawItem` на время `t`. Хост владеет WebGL-контекстом. React читает снимок и не пишет в буферы GPU.

Поток:

```
URL / клавиши / ползунки → ViewerQuery + EngineUniforms
        ↓
mount(canvas, options) → SceneHandle
        ↓
clock.seek(t) → scene.build(t) → renderer.draw
        ↓
view mode / split → fragment shader
```

## Архитектура WebGL2

Два кандидата:
1. Один модуль `App.tsx` с шейдерами внутри React.
2. Реестр сцен и общий рендерер. Сцена только собирает меши и матрицы.

Выбран второй. У каждого состояния один владелец. Модули `src/engine/` не импортируют React и DOM, кроме `HTMLCanvasElement` в `mount`.

## Стек

- Vite + React + TypeScript: каркас `bunx create-vite`.
- Сырой WebGL2 и GLSL ES 3.00. Библиотеки `three`, `@react-three/fiber` и `babylonjs` не ставятся.
- Tailwind CSS для тёмной оболочки вьюера.
- Bun: установка и `bun test`.

## Задачи

1. Каркас, `bunfig.toml`, `vercel.json`, `PLAN.md`.
2. Математика, меши, часы, камера, разбор URL, тесты.
3. Компилятор шейдеров, PBR, режимы проходов, тени.
4. Две процедурные сцены и контракт `mount`.
5. Русский UI: пилюли сцен, таймлайн, инспектор, шторка, статистика.
6. `bun test`, `bun run build`, портал `/aaa-shader-engine-lab/`, кадры и видео.

## Проверка

- `bun test` покрывает матрицы, часы, камеру, меши шестерён, режимы и URL.
- `bun run build` собирает `dist`.
- `npm run build:portal` отдаёт приложение по `/aaa-shader-engine-lab/`.
- Headless Chromium открывает обе сцены без ошибок WebGL в консоли.
