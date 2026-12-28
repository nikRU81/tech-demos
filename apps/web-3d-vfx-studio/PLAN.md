# PLAN — Студия 3D-шейдеров и VFX

Браузерная студия собирает объёмное небо, воду, GPU-частицы и релайтинг в одном WebGL2-вьюпорте. Модули `src/engine/` не зависят от React и DOM, поэтому их можно перенести в `3d-studio/packages/engine`.

## Цель

Однопользовательская студия: четыре пресета сцены, живые ползунки шейдеров, орбита камеры, снимок PNG и экспорт JSON.

## Границы MVP

Входит:
1. Полнокупольное небо с raymarch облаков, Beer-Lambert, Henyey-Greenstein и градиентом Rayleigh/Mie.
2. Вода Герстнера с аналитическими нормалями, Fresnel, поглощением по глубине, каустикой и пеной у берега.
3. Система частиц до 3000+ точек и пять пресетов VFX, включая дуги молнии.
4. Процедурные герои сцены, четыре PBR-материала и риг день-вечер.
5. Четыре пресета сцены, PNG и JSON.

Вне рамок: WebGPU, Gaussian splats, сервер, совместная работа, импорт внешних мешей.

## Источник

Подборка [3D и спецэффекты в браузере без Blender](https://t.me/ai_rostov/2448): `cloud-lab`, `wobble-fx`, `swash`, `TsubuNova`, `Eteru-ThreeJS-VFX`, `open-scenes`, `spectral`, `mote`. Студия берёт идеи шейдеров и собирает их на WebGL2. `mote` и `swash` требуют WebGPU, поэтому их пайплайн сюда не входит.

## Связь со студией

- `studio`: `3d-studio` (`P-NIK-13`, репозиторий `nikRU81/3d-studio`, пакет `packages/engine`, витрины `showcases/ocean`, `showcases/stage`, `showcases/starship`, `showcases/atrium`, `showcases/rublevka`)
- `targetShowcases`: `["3d-studio/showcases/ocean", "3d-studio/showcases/stage", "3d-studio/showcases/starship"]`
- `relation`: `feeds-engine`
- `portableModules`:
  - `apps/web-3d-vfx-studio/src/engine/clouds.ts`
  - `apps/web-3d-vfx-studio/src/engine/water.ts`
  - `apps/web-3d-vfx-studio/src/engine/vfx.ts`
  - `apps/web-3d-vfx-studio/src/engine/relight.ts`
  - `apps/web-3d-vfx-studio/src/engine/presets.ts`
  - `apps/web-3d-vfx-studio/src/engine/export.ts`
- `promotionNotes`: Pure Three.js + GLSL shader/math modules in src/engine/ with zero React/DOM coupling, ready to promote directly into 3d-studio/packages/engine and wire into showcases/ocean (water+clouds), showcases/stage (VFX+relighting), and showcases/starship (volumetric sky+plume).
- `commercialIdea`: Браузерный 3D VFX и Environment-движок (объёмные облака, физичная вода, GPU-частицы и релайтинг) для интерактивных презентаций, архитектурных шоукейсов и промо-сцен без Blender и десктопных плагинов.

`3d-studio` сейчас рисует облака текстурным куполом и частицы через WebGPU TSL. Этот движок даёт WebGL2-замену: raymarch неба, воду Герстнера, CPU-шаг частиц с GPU-отрисовкой и риг релайта.

## Форма данных

`StudioDocument` хранит идентификатор сцены, униформы облаков, воды, VFX и релайта, материал и режим смешивания. Пресеты сцены и VFX лежат в реестрах. Недопустимое состояние не собирается из разрозненных флагов.

Поток:

```
пилюли пресета / ползунки → StudioDocument
        ↓
createStudioRuntime(canvas) читает снимок документа
        ↓
clouds / water / vfx / relight обновляют униформы
        ↓
PNG с canvas, JSON из serializeStudioDocument
```

## Стек

- Vite + React + TypeScript: официальный каркас `bunx create-vite`.
- `three` + `@types/three`: WebGL2, `ShaderMaterial`, `OrbitControls`.
- Tailwind CSS: тёмная панель студии.
- Bun: установка и `bun test`.

## Задачи

1. Каркас приложения, `bunfig.toml`, `vercel.json`.
2. Чистая математика и GLSL в `src/engine/`.
3. Русский UI: вьюпорт, верхняя панель, инспектор из четырёх вкладок.
4. Юнит-тесты математики, сборка, Playwright-кадры и видео.

## Проверка

- `bun test` покрывает `clouds`, `water`, `vfx`, `relight`, `export`.
- `bun run build` собирает `dist`.
- Headless Chromium с ANGLE/SwiftShader открывает четыре пресета без ошибок консоли.
