# PLAN — Аудит ковенант по PDF (`apps/pdfctx-covenant-audit`)

## Цель
Рабочее место кредитного аналитика: проверить ковенанты, график CAPEX и отчётность АО «УралПромХолдинг» по трём многостраничным PDF и провести каждую цифру до страницы, строки и рамки.

## Источник
[pdfctx](https://github.com/StanislavV01/pdfctx) 0.4.1, MIT. Индекс без модели: дерево разделов, абзацы, таблицы без линеек, BM25 по единицам поиска, `context_pack` с бюджетом токенов, журнал чтений. Координаты в пунктах PDF, начало сверху слева.

Проба на этой машине: pdfctx разобрал кириллический PDF, нашёл безлинеечную таблицу с колонками `2025`/`2026` и вернул строку `Чистый долг / EBITDA | 2025: 2.87 | 2026: 2.98`.

## Границы MVP
Входит:
1. Три синтетических PDF холдинга и воспроизводимый конвейер `pipeline/run.py`.
2. Статический индекс: документы, разделы, блоки, единицы поиска, рамки строк и ячеек.
3. Просмотр страниц через `pdfjs-dist` с цветными рамками.
4. Дерево разделов, поиск, пять проверок ковенант, сборщик `context_pack`, журнал чтений.
5. Локальный PDF: клиентский разбор `pdfjs-dist` тем же экраном.
6. Движок в `src/engine/` без React и DOM.

Вне рамок: сервер pdfctx, MCP, языковая модель, вход, совместная работа, запись в учётную систему.

## Как подключён pdfctx
`pipeline/run.py` ставит `pdfctx==0.4.1`, собирает PDF через ReportLab и вызывает настоящий индексатор. Из SQLite выгружаются документы, разделы, блоки и единицы. Рамки строк считаются повторным проходом pdfium по тем же страницам: pdfctx хранит рамку всей таблицы, а строке нужна своя рамка. Браузер читает готовый JSON и PDF. Поиск, упаковка контекста и проверки ковенант живут в TypeScript и повторяют правила pdfctx: токен = ceil(len/4), одна лучшая единица на блок, бюджет `context_pack`, цитата со страницей и рамкой.

Числа в таблицах пишутся как `48,200`: детектор pdfctx принимает запятую и не принимает пробел внутри числа.

## Стек
- Bun + Vite + React + TypeScript, `base` из `PORTAL_BASE` или `./`.
- Tailwind CSS. Компоненты экрана свои, без отдельного UI-кита: один рабочий стол.
- `pdfjs-dist` с worker через `?url`.
- Python 3: ReportLab, pypdfium2, pdfctx.

## Задачи
1. Конвейер PDF и индекс, проверка ключевых строк.
2. Движок и `bun test`.
3. Экран на русском.
4. `bun run build`, `npm run build:portal`, проверка `/pdfctx-covenant-audit/`.

## Связь со студией
- `studio`: `cfo-studio`
- `secondaryStudios`: `[]`
- `targetShowcases`: `["cfo-studio/showcases/s5-debt-audit"]`
- `relation`: `extends`
- `portableModules`: `src/engine/types.ts`, `src/engine/tokens.ts`, `src/engine/numbers.ts`, `src/engine/search.ts`, `src/engine/tables.ts`, `src/engine/covenants.ts`, `src/engine/contextPack.ts`, `src/engine/audit.ts`, `src/engine/corpus.ts`, `src/engine/clientIndex.ts`
- `promotionNotes`: extends `cfo-studio/showcases/s5-debt-audit` with deterministic, zero-LLM PDF structural indexing, borderless financial table extraction, coordinate-level bounding-box provenance, and token-budgeted `context_pack` assembly.
- `commercialIdea`: корпоративный модуль проверки кредитных договоров и финансовой отчётности — быстрый аудит ковенант и графика CAPEX с трассировкой каждой цифры до строки и страницы PDF без отправки конфиденциальных документов в облачные языковые модели.
