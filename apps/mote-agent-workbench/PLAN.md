# PLAN — Рабочий стол агента Mote (`apps/mote-agent-workbench`)

## Цель
Показать инженеру рабочий стол, на котором механика `slavingia/mote` работает в браузере: дом `~/.mote` из обычных файлов, поиск `mote recall`, маскировка секретов, сборка системного промпта с кэшем префикса, git-история самообучения и сравнение токенов с классическим мультитул-агентом.

## Источник
Репозиторий [slavingia/mote](https://github.com/slavingia/mote): один цикл, четыре инструмента (`bash`, `read`, `edit`, `mcp`), `SOUL.md` целиком и первые `body_in_prompt` символов `BODY.md` в каждом запросе, навыки ищутся и не перечисляются, look-back после `learn_after` вызовов, `.env` рядом со знанием, `mote git` коммитит каждый ход.

## Границы однопользовательского MVP
### Что входит
1. Изолированный движок в `src/engine/`: виртуальный дом, recall, секреты, сборщик промпта, git-DAG, цикл из четырёх инструментов, экономика токенов.
2. Четыре вкладки на русском: рабочий цикл, дом и recall, история git, экономика.
3. Четыре сценария: инцидент через recall, смена пользователя с сохранением кэша, проверка API с маскировкой, длинный ход с look-back.
4. Тесты Vitest по наблюдаемому поведению движка. Сборка Vite. Скриншот и видео прохода.

### Вне рамок
- Живой вызов языковой модели, настоящий git-бинарь, сеть, авторизация.
- Полный CLI mote (`serve`, календарный раннер по cron). Календарь показан как файлы дома.

## Архитектура
Один владелец состояния: `HomeFs`, карта путей на содержимое. Цикл, recall, git и редактор читают и пишут только его.

```
seed home  →  HomeFs
                 ├─ recall(query) → окна + головы + токены
                 ├─ secrets.held / scrub
                 ├─ assemblePrompt → текст, хеш префикса, разбивка
                 ├─ gitHome.commit / show / revert
                 └─ loop.runTurn → bash|read|edit|mcp → look-back
UI читает снимки HomeFs и журнала хода
```

Данные: `HomeFile`, `RecallHit`, `AssembledPrompt`, `GitCommit`, `ToolCall`, `TurnRecord`, `EconomicsInput`. Фаза хода — размеченное объединение `idle | running | lookback | done`.

## Задачи
1. Каркас Vite + React + TypeScript, `bunfig.toml`, Tailwind, `vercel.json`.
2. Движок и синтетический дом (18 навыков, BODY.md длиннее 6000 символов, два пользователя, календарь, секреты, переключатель до 734 навыков).
3. Четыре вкладки рабочего стола.
4. Тесты, сборка, Playwright-проход, PR.

## Стек
- Bun + Vite + React + TypeScript: одностраничный каркас без сервера.
- Tailwind CSS: тёмный инженерный стол.
- Чистый TypeScript в `src/engine/`: без React и DOM.

## Studio mapping
- `studio`: `"standalone"`
- `secondaryStudios`: `["commercial-studio", "cfo-studio"]`
- `relation`: `"standalone"`
- `targetShowcases`: `[]`
- `portableModules`: `["src/engine/recall.ts", "src/engine/promptAssembler.ts", "src/engine/secretMask.ts", "src/engine/gitHome.ts", "src/engine/economics.ts"]`
- `promotionNotes`: "Токен-экономный runtime-паттерн (SOUL/BODY split, on-demand recall, prefix cache, git-память) переносим в агентские движки всех студий."
- `commercialIdea`: "Аудитор и конструктор токен-экономики корпоративных ИИ-агентов: снижает расходы на промпты и кэш-промахи в 3–10× и делает самообучение агента аудируемым через git."

## Правила данных и интерфейса
- Только синтетические имена компаний и систем.
- Весь видимый текст на русском, кроме имён файлов, команд и инструментов mote.
- Экран выглядит как рабочий инженерный стол.
