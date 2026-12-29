# PLAN — Клиент 360° и подготовка встреч (`apps/ai-account-360-planner`)

## Цель
Дать менеджеру ключевых клиентов поставщика «ВекторПром» одно рабочее место, где агент собирает живой клиентский 360°, ранжирует действия с ожидаемой ценностью и готовит бриф встречи, а после встречи голос превращается в поля CRM с подтверждением человеком.

## Границы однопользовательского MVP
### Что входит
1. Реестр ~60 ключевых клиентов с индексом здоровья, отраслью и риском оттока.
2. Карточка 360°: лента внешних сигналов, история заказов за 24 месяца, кросс-селл по правилам ассоциаций, детектор потери объёма, позиция цены и маржи.
3. Агентский конвейер plan → tools → observations → decision с видимой трассой и шлюзом утвердить / отклонить.
4. Предвстречный бриф и план питча с цитатами исходных записей.
5. Запись или загрузка аудио, расшифровка Whisper в браузере, запасной русский протокол, извлечение полей CRM и обновление плана клиента после подтверждения.

### Вне рамок
- Живые новости, ERP, CRM и платные ключи модели.
- Реальные имена действующих компаний.
- Сервер, вход и совместная работа.

## Архитектура
Один владелец состояния: `WorkspaceSession`. Движки в `src/engine/` не знают React.

```
seed(mulberry32) → Catalog
                      ↓
              WorkspaceSession
     ↙          ↓           ↓            ↘
 account360  crossSell    churn     meetingExtract
                      ↓
                   agent.ts
                      ↓
         список / 360 / бриф / голос / трасса
```

Две формы рассматривались: отдельные хранилища на экран и одна сессия. Выбрана сессия, потому что утверждение рекомендации и протокола встречи должны сразу менять план того же клиента.

`AgentRun.phase` — конечный автомат: `idle`, `planning`, `running_tools`, `observing`, `deciding`, `awaiting_hitl`, `applied`, `rejected`.
`MeetingCapture.phase`: `idle`, `recording`, `transcribing`, `extracting`, `reviewing`, `approved`, `rejected`.
`AccountHealth` считается из тренда объёма, маржи, риска оттока и давности последнего заказа.

Поиск сигналов: MiniSearch (BM25). Если загрузится модель `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, ранжирование смешивается с косинусом эмбеддингов. Иначе остаётся BM25, и интерфейс показывает активный движок.
`LLMProvider` выключен по умолчанию. Бриф собирается шаблоном из извлечённых фактов.

## Задачи
1. Каркас Vite + React + TypeScript + Tailwind + shadcn-компоненты.
2. Схемы Zod, генератор каталога и движки 360, кросс-селла, оттока, извлечения встречи и агента.
3. Экраны на русском: реестр, 360°, бриф, голос в CRM, трасса агента.
4. Тесты `bun test` на правила, извлечение и конвейер.
5. Сборка, браузер, снимок и видео.

## Стек
- Bun: установка, скрипты и тесты.
- Vite + React + TypeScript: клиент без сервера.
- Tailwind CSS + shadcn-компоненты: плотный рабочий интерфейс.
- Zod: разбор сущностей на границе каталога.
- MiniSearch: BM25 по сигналам и протоколам.
- `@huggingface/transformers`: эмбеддинги и Whisper в браузере.
- `@tanstack/react-table`: реестр клиентов.
- Recharts: объём и маржа за 24 месяца.
- date-fns: даты заказов, встреч и обязательств.

## Studio mapping
- slug: ai-account-360-planner
- studio: commercial-studio
- targetShowcases: []
- relation: new-showcase (reference: commercial-studio/examples/handoff)
- portableModules: ["src/engine/account360.ts", "src/engine/crossSell.ts", "src/engine/churn.ts", "src/engine/meetingExtract.ts", "src/engine/agent.ts"]
- promotionNotes: cross-sell/churn analytics and meeting-to-CRM extraction can become reusable account-review modules for Commercial Studio's repeat-client work.
- commercialIdea: ежемесячный разбор ключевых клиентов поставщика (где растём, где теряем, что предложить) плюс автоматический протокол встреч в CRM; подписка на отдел продаж.

## Отложено
- Подключение OpenAI-совместимой модели после ручного включения `LLMProvider`.
- Импорт живой выгрузки заказов из ERP.
