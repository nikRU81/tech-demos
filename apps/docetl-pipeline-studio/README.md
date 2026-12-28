# DocETL Студия

Рабочее место для разбора договоров и актов поставщиков по конвейеру [DocETL](https://github.com/ucbepic/docetl): `map`, `unnest`, `resolve`, `reduce`. Переключатель сравнивает базовый план с переписанным планом MOAR и выгружает `pipeline.yaml`.

```bash
bun install && bun run dev
```

Тесты и сборка:

```bash
bun test
bun run build
```
