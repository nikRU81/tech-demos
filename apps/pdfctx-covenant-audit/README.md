# Аудит ковенант по PDF

Рабочее место кредитного аналитика для АО «УралПромХолдинг». Три многостраничных PDF индексируются `pdfctx` 0.4.1. Браузер читает готовый индекс, рисует страницы через `pdfjs-dist` и показывает рамки абзацев, строк и ячеек.

## Запуск

```bash
bun install
bun run dev
```

Сборка: `bun run build`. Тесты движка: `bun test`.

## Конвейер

```bash
python3 pipeline/run.py
```

Скрипт ставит зависимости из `pipeline/requirements.txt`, собирает PDF в `public/docs/` и пишет `public/index/corpus.json`. Атрибуция MIT: `pipeline/NOTICE`.

## Движок

Каталог `src/engine/` не зависит от React и DOM: поиск, разбор чисел, выборка ячеек, проверки ковенант, `context_pack`, журнал чтений, клиентская индексация извлечённых страниц.

Пути к PDF, индексу и worker задаются через `import.meta.env.BASE_URL`, чтобы сборка открывалась по `/pdfctx-covenant-audit/`.
