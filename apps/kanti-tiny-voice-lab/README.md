# Лаборатория голоса Kanti Tiny

Офлайн-синтез английской речи 24 кГц в браузере на движке Kanti Tiny (254 КБ, Apache-2.0).

```sh
bun install
bun run dev
```

Сборка: `bun run build`. Проверка с префиксом портала: `bunx vite build --base=/kanti-tiny-voice-lab/`.

Официальный пакет `kanti-tts@1.0.0` лежит в `vendor/kanti-tts`, потому что публикация моложе трёх суток и не проходит `minimumReleaseAge`. WASM внутри пакета настоящий: gzip WebAssembly Kanti Tiny.

Kanti Small 5.4 МБ в открытых весах нет. Лаборатория сравнивает Tiny по сидам и показывает спецификацию Small без поддельного аудио.
