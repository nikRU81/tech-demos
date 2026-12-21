# fusion-mcp-change-impact

Инженерное изменение геометрии в Autodesk Fusion (MCP) и влияние на объём, трудоёмкость и себестоимость партии.

## Запуск

```bash
cd apps/fusion-mcp-change-impact
bun install
bun run dev
```

## Переменные окружения

| Переменная | Описание |
|------------|----------|
| `FUSION_MCP_URL` | Базовый URL Fusion MCP-сервера. При наличии маршрут `POST /api/fusion/mcp` проксирует вызов инструмента; при ошибке или отсутствии URL используется локальный параметрический движок (UI одинаковый). |

Скопируйте `.env.example` в `.env.local` при необходимости.

## Проверки

```bash
bun test
bun run build
```

## Источник

[Autodesk Fusion MCP announcement](https://x.com/adskFusion/status/2133641420732801194)