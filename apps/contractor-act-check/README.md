# contractor-act-check

Демо: менеджер за минуту сверяет скан акта КС-2 с договорной ведомостью, видит завышения по объёму и цене в рублях и получает вердикт «Принять» / «Вернуть на доработку». Все данные синтетические.

## Стек

- Bun, Next.js App Router, shadcn/ui
- Извлечение строк акта: [Kimi Vision](https://platform.kimi.ai/docs/guide/use-kimi-vision-model) через Moonshot OpenAI-compatible API (`openai` SDK, модель `kimi-k3.1-pro` по умолчанию). Пример curl: `scripts/extract-with-cli.sh`
- Сверка позиций: чистый TypeScript в `src/features/reconcile/`

## Запуск

```bash
cd apps/contractor-act-check
bun install
bun run scripts/generate-act-scans.ts   # PNG сканов (нужен sharp)
bun run dev
```

Тесты логики сверки:

```bash
bun test
```

## Переменные окружения

Скопируйте `.env.example` в `.env.local`. Без `MOONSHOT_API_KEY` приложение работает в **демо-режиме** (заранее извлечённый JSON для трёх bundled-актов, баннер «демо-режим, без ключа»).

Опционально:

- `MOONSHOT_BASE_URL` — по умолчанию `https://api.moonshot.ai/v1` (для CN-региона можно указать `https://api.moonshot.cn/v1`)
- `KIMI_MODEL` — по умолчанию `kimi-k3.1-pro`

Если Kimi недоступен или вернул ответ не по схеме, показывается заранее извлечённый JSON и предупреждение.

## Что на экране

- Выбор акта КС-2 (февраль / март / апрель 2026)
- Слева: скан формы, справа: договор (~18 позиций) для «Площадка А, участок трубопроводов Т-12»
- Таблица сверки: OK / перебор объёма / цена выше договора / нет в договоре, отклонение в ₽
- Полоса итогов и вердикт с краткими причинами

## Vercel

В корне приложения лежит `vercel.json` с `{"framework":"nextjs"}`. Укажите Root Directory `apps/contractor-act-check` в настройках проекта.