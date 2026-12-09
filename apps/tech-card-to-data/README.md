# Скан техкарты → данные для подготовки программ ЧПУ и производства

Демо **tech-card-to-data**: учебный скан операционной карты → структурированные операции, проверка, экспорт (JSON, B2MML XML, CSV), расчёт по заявке, поиск по техпроцессам и черновик УП для ЧПУ.

## Запуск

```bash
cd apps/tech-card-to-data
bun install
bun run generate-scans
bun run dev
```

## Демо-режим

Без `MINIMAX_API_KEY` приложение работает с предзагруженными извлечениями и показывает баннер **«Демо-режим, без ключа»**.

## Переменные окружения

См. `.env.example`: `MINIMAX_API_KEY`, опционально `MINIMAX_MODEL`, `MINIMAX_BASE_URL`.

## Проверки

```bash
bun test
bun run lint
bun run build
```

## Деплой (Vercel)

Корень проекта: `apps/tech-card-to-data`, `vercel.json` с `{"framework":"nextjs"}`.