# supplier-quote-compare

Одностраничное демо для менеджера закупок: сравнение 2–3 коммерческих предложений поставщиков с единой спецификацией (BoQ), подсветка расхождений по цене и объёму, вердикт **брать** / **уточнить** / **отклонить** по каждому поставщику.

Данные полностью синтетические (учебный кейс участка УП-7 / МН-04).

## Запуск локально

```bash
cd apps/supplier-quote-compare
bun install
bun run generate-scans   # PNG сканы КП в public/quotes/
bun run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Демо-режим

Без `TINKER_API_KEY` приложение показывает баннер **«Демо-режим, без ключа»** и использует предзагруженные JSON в `src/data/extractions/`. Логика сравнения и вердикты работают так же, как с живым извлечением.

## Inkling 2 Mini через Tinker

| Переменная | Описание |
|------------|----------|
| `TINKER_API_KEY` | Bearer-токен Tinker |
| `INKLING_MODEL` | По умолчанию `thinkingmachines/Inkling-2-Mini:peft:65536:free` |
| `TINKER_BASE_URL` | По умолчанию официальный OpenAI-compatible endpoint |

Документация:

- [Tinker OpenAI overview](https://tinker-docs.thinkingmachines.ai/inference/openai/overview/)
- [Chat completions](https://tinker-docs.thinkingmachines.ai/inference/openai/chat-completions/)
- [Модели и цены](https://tinker-docs.thinkingmachines.ai/tinker/models/models_and_pricing/)

Пример curl (после `chmod +x scripts/extract-with-tinker.sh`):

```bash
export TINKER_API_KEY=...
./scripts/extract-with-tinker.sh kp-volga
```

Скопируйте `.env.example` в `.env.local` для `bun run dev`.

## Тесты и сборка

```bash
bun test
bun run lint
bun run build
```

## Деплой

`vercel.json` задаёт `{"framework":"nextjs"}`. В Vercel укажите корень проекта `apps/supplier-quote-compare/`.