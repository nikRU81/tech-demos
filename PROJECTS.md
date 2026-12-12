# tech-demos · Приложения и идеи

Коллекция независимых веб-демо. У шести приложений есть собственные зависимости и команды запуска. В каталоге выбранного приложения выполните `bun install --frozen-lockfile`, затем `bun run dev`. Требования к ключам приведены в README каждого примера.

## Приложения и идеи

- [Supermemory Playground](apps/supermemory-playground/) сохраняет заметки и находит их при следующем диалоге.
- [Карта рисков](apps/anatomy-risk-map/) раскрашивает оборудование насосной станции по уровню риска. Из карточки узла можно перейти к приоритетным действиям.
- [Сверка акта КС-2](apps/contractor-act-check/) сопоставляет строки акта с договором и показывает завышения объёма или цены.
- [Сравнение предложений](apps/supplier-quote-compare/) приводит позиции поставщиков к общей спецификации и помогает проверить сопоставимость цен.
- [Оцифровка техкарты](apps/tech-card-to-data/) превращает скан в редактируемые операции с экспортом в JSON, XML и CSV.
- [Агент технолога](apps/tech-fund-technologist-agent/) ищет аналоги в учебном фонде из 48 деталей и предлагает черновой маршрут с указанием исходных операций.
- [Claude Mods Playground](apps/claude-mods-playground/PLAN.md) остался проектным планом. Идея состоит в визуальном разборе того, как обработчики пропускают, изменяют или останавливают имитацию вызова инструмента.

## Проверка

На Bun 1.4.5 прошёл 81 тест в пяти приложениях. Для шести проектов прошли генерация типов Next.js и проверка TypeScript. В карте рисков исправлены чтение и запись React ref во время рендера. Повторный запуск ESLint в этом приложении прошёл с одним предупреждением о зависимостях эффекта наблюдения за видимостью. Запросы к платным API и публикация в Vercel не выполнялись.

## Что улучшить

1. Для Supermemory добавить тесты поиска на локальных ответах API. Явно разделить данные разных пользователей перед открытием общего доступа.
2. Запускать `next typegen` перед автономной проверкой типов и держать отдельные задания CI для изменённых приложений.

## Где искать прежние версии

Срез на 12 декабря 2026 года. Основная ветка [`main`](https://github.com/nikRU81/tech-demos/tree/ba6bc14f3dd913c66604314debb44f1cf2636491), версия [`ba6bc14f`](https://github.com/nikRU81/tech-demos/commit/ba6bc14f3dd913c66604314debb44f1cf2636491). Число уникальных коммитов в доступной истории — **40**. Ссылки ниже закреплены за версиями до аудита.

### Папки задач и приложений

В указателе собраны пути из `tasks` и `apps`, в том числе из других веток. Путь может обозначать отдельный этап одного проекта. Дата относится к изменению файлов, а не к выпуску приложения.

| Дата | Открыть папку |
| --- | --- |
| 2026-12-09 | [`apps/tech-fund-technologist-agent`](https://github.com/nikRU81/tech-demos/tree/9c17f7ce4a15b42e577f44acfaba9b62dbdbb6fd/apps/tech-fund-technologist-agent) |
| 2026-12-09 | [`apps/tech-card-to-data`](https://github.com/nikRU81/tech-demos/tree/b39fa9fbe7e7dc2de385a9d060a60da3baa83d76/apps/tech-card-to-data) |
| 2026-12-04 | [`apps/supplier-quote-compare`](https://github.com/nikRU81/tech-demos/tree/dd4975a1dc757e669a06849a871fcf2e31b7c9c5/apps/supplier-quote-compare) |
| 2026-12-02 | [`apps/contractor-act-check`](https://github.com/nikRU81/tech-demos/tree/124d2bffddfde603530d96e2666b6f34e08cf844/apps/contractor-act-check) |
| 2026-10-20 | [`apps/anatomy-risk-map`](https://github.com/nikRU81/tech-demos/tree/71ea1f43ebc63d44395478e95f17671963d32b63/apps/anatomy-risk-map) |
| 2026-10-20 | [`apps/supermemory-playground`](https://github.com/nikRU81/tech-demos/tree/71ea1f43ebc63d44395478e95f17671963d32b63/apps/supermemory-playground) |
| 2026-09-15 | [`apps/claude-mods-playground`](https://github.com/nikRU81/tech-demos/tree/880ace1d887d99b364a5f2cff9715e1136f81e1e/apps/claude-mods-playground) |

### Ветки и теги

Откройте название для просмотра файлов или дату для перехода к истории изменений. Резервные копии и экспериментальные ветки могут быть неполными.

| Снимок | История |
| --- | --- |
| [`main`](https://github.com/nikRU81/tech-demos/tree/ba6bc14f3dd913c66604314debb44f1cf2636491) | [2026-12-09](https://github.com/nikRU81/tech-demos/commits/ba6bc14f3dd913c66604314debb44f1cf2636491/) |
| [`agent/nik1524-poteto-rule`](https://github.com/nikRU81/tech-demos/tree/da08309b1215383e4c663f5d3d981a94fab4e3e5) | [2026-10-17](https://github.com/nikRU81/tech-demos/commits/da08309b1215383e4c663f5d3d981a94fab4e3e5/) |
| [`cursor/anatomy-risk-map-189c`](https://github.com/nikRU81/tech-demos/tree/1dab642010bea612092bc85e573ad18a29adb0a4) | [2026-10-19](https://github.com/nikRU81/tech-demos/commits/1dab642010bea612092bc85e573ad18a29adb0a4/) |
| [`cursor/contractor-act-check-9186`](https://github.com/nikRU81/tech-demos/tree/5064f95fae767dd011b1d901fa5340e4e7d2c178) | [2026-12-02](https://github.com/nikRU81/tech-demos/commits/5064f95fae767dd011b1d901fa5340e4e7d2c178/) |
| [`cursor/supermemory-playground-0b22`](https://github.com/nikRU81/tech-demos/tree/77ee7ef7378d32dff34e43e9a7bb29a4b8a00d15) | [2026-09-07](https://github.com/nikRU81/tech-demos/commits/77ee7ef7378d32dff34e43e9a7bb29a4b8a00d15/) |
| [`cursor/supplier-quote-compare-2035`](https://github.com/nikRU81/tech-demos/tree/ac7543ffa444d5cec5fdee737af5d42319066135) | [2026-12-04](https://github.com/nikRU81/tech-demos/commits/ac7543ffa444d5cec5fdee737af5d42319066135/) |
| [`cursor/tech-card-to-data-f0be`](https://github.com/nikRU81/tech-demos/tree/b39fa9fbe7e7dc2de385a9d060a60da3baa83d76) | [2026-12-09](https://github.com/nikRU81/tech-demos/commits/b39fa9fbe7e7dc2de385a9d060a60da3baa83d76/) |
| [`cursor/tech-fund-technologist-agent-f60d`](https://github.com/nikRU81/tech-demos/tree/9c17f7ce4a15b42e577f44acfaba9b62dbdbb6fd) | [2026-12-09](https://github.com/nikRU81/tech-demos/commits/9c17f7ce4a15b42e577f44acfaba9b62dbdbb6fd/) |
| [`fix/contractor-act-check-model-and-fetch`](https://github.com/nikRU81/tech-demos/tree/3d762a0b30902205b8a0a9a6d1548cfe4e41edc5) | [2026-11-27](https://github.com/nikRU81/tech-demos/commits/3d762a0b30902205b8a0a9a6d1548cfe4e41edc5/) |
| [`fix/per-app-vercel-json`](https://github.com/nikRU81/tech-demos/tree/2d6f514e87c90ad806657ab58ed10187840a5fbe) | [2026-10-20](https://github.com/nikRU81/tech-demos/commits/2d6f514e87c90ad806657ab58ed10187840a5fbe/) |
