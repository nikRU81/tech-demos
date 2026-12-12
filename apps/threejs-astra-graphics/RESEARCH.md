# Three.js + Astra 6.3: исследование высококачественной браузерной 3D-графики

Дата: 2026-12-12. Статус: исследование и предлагаемый стандарт для будущих демо; не реализованное приложение.

## 1. Референс и границы доказательности

- Исходный пост Majid Manzarpour: https://x.com/majidmanzarpour/status/2131769885617221781?s=12
- Связанный инструментарий автора: https://github.com/majidmanzarpour/threejs-game-skills
- Видео и исходный код конкретной сцены не были доступны для изучения. Поэтому нельзя утверждать, какие именно шейдеры, модели, ассеты, версия Three.js или методы использованы в ней.
- Название Astra 6.3 и Persistent Mode рассматриваются как целевой AI-workflow; доступность конкретной модели, режима и синтаксис выбора проверить в установленном Codex перед запуском. Возможности модели не заменяют измерений качества рендера.
- Ниже — результаты исследования и предлагаемая архитектура, не результаты проведенного benchmark.

## 2. Главная идея

Сочетание Three.js WebGPU, TSL, качественных ассетов, технического арта и замкнутого цикла визуальной проверки агентом. Не считать задачу завершенной по факту компиляции. Агент должен увидеть кадры и движение, найти дефекты, улучшить сцену и подтвердить производительность.

```mermaid
flowchart TD
  A[Референсы и критерии] --> B[Codex / Astra]
  B --> C[Agent skills / art direction]
  C --> D[Procedural geometry / Blender / GLB]
  C --> E[TSL materials / lighting / VFX]
  C --> F[Physics / GPU compute / animation]
  D --> G[Three.js WebGPURenderer]
  E --> G
  F --> G
  G --> H[Render passes / cinematic post-processing]
  H --> I[Browser / interactive scene]
  I --> J[Playwright screenshots / video / profiling]
  J --> K[Visual Eval and defect log]
  K --> B
```

## 3. Skills автора

Репозиторий threejs-game-skills содержит специализированные роли для разработки игр: директор, графика, VFX, gameplay, 3D-ассеты, изображения, аудио, UI, профилирование и QA. В исследовании выделены следующие имена; перед установкой проверить актуальный список и содержимое upstream.

| Skill | Назначение |
|---|---|
| threejs-game-director | Координация, архитектура, план |
| threejs-aaa-graphics-builder | Геометрия, освещение, PBR, шейдеры |
| threejs-aaa-vfx-builder | Дым, огонь, частицы, эффекты |
| threejs-gameplay-systems | Физика, игровая логика |
| threejs-3d-generator | 3D-модели |
| threejs-image-generator | Текстуры и концепты |
| threejs-audio-generator | Звук |
| threejs-game-ui-designer | HUD и интерфейс |
| threejs-debug-profiler | CPU/GPU и оптимизация |
| threejs-qa-release | Тесты, проверка визуала |

Кандидат команды установки (сначала проверить help и upstream, провести review стороннего кода и зафиксировать версию/commit; не устанавливать автоматически все глобальные skills):

```bash
npx skills add majidmanzarpour/threejs-game-skills --skill '*' -a codex -g -y
```

Для данного монорепозитория соблюдать AGENTS.md: Bun, minimumReleaseAge=259200, planning skill, PLAN.md, один PR, видео и скриншот работающего приложения при реализации, Vercel. Использование Astra вместо модели по умолчанию относится именно к будущему эксперименту по запросу владельца.

## 4. Технологический стек

| Слой | Выбор | Примечание |
|---|---|---|
| Agent | Codex + Astra 6.3 | Persistent Mode при наличии, visual feedback |
| App | TypeScript + Vite + Bun | Зафиксировать версии, lockfile |
| Renderer | Three.js WebGPURenderer | Проверить текущий релиз и совместимость; r185 — кандидат, не обязательная версия |
| Shaders | TSL, WGSL | TSL-first, WGSL для специализированных вычислений при необходимости |
| Fallback | WebGL 2 | Отдельный reduced-quality путь; compute не переносится автоматически |
| Geometry | BufferGeometry, instancing, noise, SDF | Процедурные формы, LOD, повторяемые элементы |
| Asset authoring | Blender CLI + Python | Сложная геометрия, UV, bake, rig; glTF/GLB |
| AI assets (optional) | Tripo, image generation | Проверить API, лицензии, топологию, текстуры |
| Asset optimization | glTF Transform, Meshopt, KTX2/Basis | Уменьшение передачи и GPU-памяти |
| Physics | Rapier | Fixed timestep, interpolation, collision |
| Audio | Web Audio API | Пространственный звук, слои и envelopes |
| Browser QA | Playwright | Скриншоты, видео, runtime errors, фиксированные сценарии |
| Profiling | Chrome DevTools, renderer counters, GPU timing where supported | FPS, p95 frame time, draw calls, memory |

## 5. Технический арт и десять составляющих качества

1. **Процедурная геометрия:** FBM/Voronoi noise, сплайны, деформации, SDF, инстансинг; сложные силуэты вместо набора примитивов. Геометрия и реальные пропорции важнее постэффектов.
2. **PBR:** metalness, roughness, normal, AO, clearcoat, transmission, anisotropy при поддержке. Использовать корректные цветовые пространства (цветовые текстуры sRGB, данные в linear/no color space). Микродетали, вариативность материала и физически согласованное освещение.
3. **IBL:** HDR environment, PMREM, отражения и корректная экспозиция. Особенно важно для металла и стекла.
4. **Непрямой свет:** AO/GTAO, SSGI, probes, baked lighting. Screen-space эффекты имеют артефакты на границе кадра и при disocclusion; не выдавать за полное GI.
5. **Volumetrics:** ray marching поля плотности, шум, рассеивание, туман, дым, световые лучи, половинное разрешение с temporal resolve. Ограничить число шагов и overdraw.
6. **Surface shaders:** волны Герстнера/FFT, Fresnel, foam, отражения, refraction и caustics по бюджету. Слоистые материалы для износа, влажности, природных поверхностей.
7. **GPU particles:** storage buffers и compute для обновления позиций, скорости, lifetime, turbulence. Отдельная упрощенная реализация для WebGL2; ограничить прозрачный overdraw.
8. **Animation:** skeleton, IK, procedural motion, fixed-step physics, плавные переходы, camera tracking. Motion quality проверять по видео, не по одному кадру.
9. **Post-processing:** HDR bloom, tone mapping, color grading, AA/temporal AA, DOF, motion blur по необходимости. Не маскировать плохую геометрию чрезмерным bloom.
10. **Art direction:** согласованная палитра, свет, масштаб, референсы, композиция, FOV, ключевые кадры, читаемые силуэты. Оценивать художественную целостность отдельно от количества эффектов.

### WebGPU и TSL

WebGPU предоставляет graphics и compute pipelines, storage buffers и более гибкую работу с GPU. Он не гарантирует красивую картинку и не превращает автоматически сложные WebGL-сцены в более быстрые. TSL позволяет описывать материалы, вычисления и post-processing на уровне узлов Three.js. Поддержку конкретного эффекта и fallback проверять в выбранном релизе. Feature detection, обработка ошибок и потери GPU device обязательны для рабочего демо.

## 6. Render pipeline (концептуальная схема)

| Этап | Результат |
|---|---|
| Compute / simulation | Обновление частиц, физики, деформаций |
| Geometry / lighting | PBR scene, direct lights, IBL, shadows |
| Scene render / MRT | Linear HDR, depth, normals, velocity при необходимости |
| Indirect effects | AO/SSGI/reflection approximation |
| Volumetrics | Fog, atmosphere, smoke |
| Temporal resolve | Стабилизация и AA |
| Cinematic passes | Bloom, DOF, motion blur если оправданы |
| Output | Tone mapping, grading, color space conversion |

Порядок не универсален; зависит от конкретного render graph. Избегать двойного tone mapping и color conversion. Для post-processing использовать API выбранной версии Three.js. MRT позволяет подготовить несколько буферов за проход, но повышает bandwidth и расход памяти.

## 7. Стратегия создания ассетов

| Режим | Сильные стороны | Ограничения |
|---|---|---|
| Pure Code | Детерминизм, управляемость, механизмы, ракеты, города, планеты | Сложные органические формы и натуральный микрорельеф требуют много работы |
| Blender CLI/Python | Hard surface, UV, bake, rig, сложные объекты | Отдельный asset pipeline и экспорт |
| AI-generated 3D | Быстрые органические формы, персонажи, концепты | Проверить topology, UV, лицензии, mesh cleanup, масштаб |

Предпочтительный production-путь — гибридный. Pure Code полезен для оценки возможностей агента без внешних ассетов. Не смешивать результаты двух режимов в сравнительном эксперименте; записывать происхождение каждого ассета.

## 8. Visual feedback workflow

1. Сформировать набор референсов, критерии, target device, fixed camera shots, разрешение и сценарий движения.
2. Построить минимальный representative scene: геометрия → материалы → свет → VFX → постобработка.
3. Запустить приложение в реальном браузере. Сохранить seed, время симуляции, позицию камеры, renderer backend, версию браузера и GPU.
4. Снять несколько кадров, видео анимации, консоль и performance trace.
5. Сравнить с референсами; зафиксировать дефекты и scorecard; отдельно проверить отсутствие placeholders, артефактов и runtime errors.
6. Улучшить одну группу дефектов, провести повторное измерение, проверить регрессии.
7. Повторять в рамках бюджета итераций. Если критерии недостижимы, задокументировать фактические показатели и остаточные дефекты, а не объявлять успех.
8. Сохранить артефакты для PR, документацию и reproducible commands.

## 9. Предлагаемый Visual Eval

Шкала 0–10: 0 — отсутствует, 5 — типовой прототип, 8 — качественный production-ready уровень для заданного референса, 10 — исключительное качество в рамках цели. Порог: среднее >= 8.5, каждая критичная применимая категория >= 8, все hard gates пройдены. N/A только с обоснованием. Оценки ниже — ориентиры, не измерения.

| Категория | Цель | Проверка |
|---|---:|---|
| Геометрия | 9 | Силуэты, пропорции, близкие планы |
| PBR | 9 | Поведение материалов в разных ракурсах и свете |
| Свет и тени | 9 | Контактные тени, экспозиция, глубина |
| Анимация | 9 | Плавность, стабильность, физическая согласованность |
| Окружение | 8 | Пространственная композиция, отсутствие очевидного повторения |
| VFX | 9 | Правдоподобность, согласованность цвета и движения |
| Камера | 9 | Читаемость, ракурсы, композиция |
| Постобработка | 8 | Отсутствие clipping, excessive bloom, ghosting |
| UI | 8 | Читаемость, доступность, управление |
| Производительность | 8 | Подтвержденная стабильность на целевом устройстве |

Hard gates: production build, smoke tests, отсутствие необработанных runtime errors и missing assets, корректные interaction/resize, проверка fallback, реальные screenshots и видео. Пиксельное сравнение с golden images служит для регрессий, не заменяет художественное суждение. Никаких вымышленных score/FPS.

## 10. Performance budgets

Стартовые ориентиры из предыдущего анализа, не универсальные пределы Three.js; откалибровать на целевых устройствах и сверить с текущим upstream.

| Метрика | Desktop | Mobile |
|---|---:|---:|
| FPS target | 60 | 30+ |
| Frame budget | 16.67 ms | 33.33 ms |
| Draw calls | <=300 | <=150 |
| Triangles | <=750k | <=300k |
| Texture memory | <=256 MB | <=128 MB |
| Shadow-casting lights | 2 | 1 |
| Shadow map | 2048² | 1024² |
| Extra post passes | 2 | 0–1 |

Качество не должно зависеть только от FPS: записывать p50/p95 frame time, длительность теста, warm-up, GPU/CPU, браузер, DPR и разрешение. DPR 3 увеличивает число пикселей в 9 раз относительно DPR 1 (при прочих равных). Использовать adaptive resolution, instancing, LOD, culling, texture compression, GPU compute, лимиты overdraw, lazy loading, освобождение ресурсов. Отдельно проверить мобильный Safari и Chrome. Без реального устройства мобильный benchmark не считается подтвержденным.

## 11. Кандидат демонстрации: Starship Launch Simulator

Предлагаемый технический пример (не реализован):

| Подсистема | Метод |
|---|---|
| Starship/Super Heavy, башня, стартовый стол | Параметрическая геометрия или Blender Python, GLB |
| Стальная обшивка | Anisotropic PBR, IBL, procedural roughness |
| Теплозащитные плитки | Instancing, hex pattern |
| Пламя и струя | Emissive TSL, GPU particles, procedural shock-like patterns |
| Дым/пар | Volumetric noise/ray marching, reduced-resolution pass |
| Движение | Procedural animation, fixed timestep, rigid bodies |
| Небо | Rayleigh/Mie scattering approximation |
| Камера | Tracking, FOV, controlled shake |
| Звук | Web Audio, многослойный звук с user gesture |
| HUD | HTML/CSS/TS, рус/англ при необходимости |

Сначала доказать качество отдельного вертикального среза (корпус, свет, струя, дым, камера и звук), затем расширить интерактивность. Это визуальная симуляция, не инженерная модель реального запуска.

## 12. Предлагаемая структура будущего демо

Не создавать отдельный репозиторий; использовать текущий monorepo. Только после утверждения реализации и planning skill:

```text
apps/threejs-astra-graphics/
  RESEARCH.md
  PLAN.md
  package.json
  bunfig.toml
  src/
    engine/{renderer,materials,shaders,lighting,volumetrics,particles,physics,animation,camera,audio}/
    scenes/
    ui/
  tools/{blender,asset-pipeline,browser-capture}/
  evals/{visual-quality,motion-quality,performance}/
  references/
  tests/
```

Переиспользуемые части выделять только после проверки в нескольких сценах и отдельного согласования изменения shared layout. Не затрагивать соседние apps.

## 13. Master prompt (для Codex)

```text
MISSION: Build a cinematic real-time interactive browser 3D experience.
Act as a senior AAA graphics engineer, technical artist, procedural 3D specialist and game director.
Use the reviewed threejs-game-director and relevant graphics, VFX, profiling and QA skills.
Respect this repository's AGENTS.md and planning workflow. Use Bun and pin dependencies.

OBJECTIVE
Deliver a representative scene with high-end real-time visual quality, not a generic Three.js prototype.
Establish target hardware, references, scale, camera language, material palette and acceptance criteria.
Use TypeScript, Vite, WebGPURenderer and TSL-first shading; explicit reduced-quality fallback.
Use PBR, HDR lighting, geometry detail, GPU particles, volumetrics and cinematic passes where justified.
Use Blender Python for complex assets if allowed; document asset origins and licenses.

AUTONOMOUS VISUAL ITERATION
Build scene; launch a real browser; capture deterministic screenshots and motion video.
Inspect defects in geometry, materials, lighting, animation, VFX, camera, UI and performance.
Record evidence and scores; fix weak categories; profile and repeat.
Do not declare success simply because the app compiles. Do not invent benchmark results.
Use persistent reasoning if supported. Bound iterations and report remaining blockers.

ACCEPTANCE
Average Visual Eval >= 8.5, every applicable critical category >= 8.
Target 60 FPS desktop and >=30 FPS mobile on specified devices; measure actual frame times.
Production build, runtime smoke tests, working interactions, fallback and reproducible captures.
Deliver source, render architecture, scorecard, performance report, screenshots and video in one PR.
```

## 14. Reference library

- Original post: https://x.com/majidmanzarpour/status/2131769885617221781?s=12 (video not inspected).
- Author's skills: https://github.com/majidmanzarpour/threejs-game-skills
- Three.js official docs: https://threejs.org/docs/
- TSL: https://threejs.org/docs/pages/TSL.html
- WebGPU renderer: https://threejs.org/docs/pages/WebGPURenderer.html
- WebGPU examples: https://threejs.org/examples/?q=webgpu
- Example candidate: https://threejs.org/examples/webgpu_volume_lighting_traa.html
- Three.js source and LLM docs: https://github.com/mrdoob/three.js
- WebGPU specification: https://www.w3.org/TR/webgpu/
- glTF: https://www.khronos.org/gltf/
- Blender Python: https://docs.blender.org/api/current/
- Playwright: https://playwright.dev/docs/intro
- Codex docs: https://developers.openai.com/codex/
- Gallery: https://madewiththreejs.com/

## 15. Decision and open items

Recommended direction: Codex/Astra + reviewed agent skills + Three.js WebGPU/TSL + hybrid asset pipeline + automated Visual Eval. Exact implementation and quality of the original X demo remain unverified. Next implementation step: capture the source reference if available; pin dependencies; prepare PLAN.md and a small representative benchmark scene; compare Pure Code vs hybrid asset pipeline on identical cameras and hardware. No application, video, benchmark, deployment or installation was performed as part of this documentation-only change.
