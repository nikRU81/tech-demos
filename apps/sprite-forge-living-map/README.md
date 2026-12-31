# Космодром «Север»

Живая карта вымышленного космодрома. Базовые кадры рисует `pipeline/draw_base.py`. Стадии Agent Sprite Forge 1.2.1 (коммит `b04eff2879d7197150dc0cc62ced638d3f0ddeb8`) режут листы, собирают восемь направлений, дыхание покоя, карты высоты и нормалей и обломки бака. Сцена рисуется в WebGL2.

```
python3 pipeline/run.py
bun install
bun run dev
bun test
bun run build
```

`pipeline/run.py` пишет `public/assets/` и `pipeline/manifest.json`. Пути ассетов идут от `import.meta.env.BASE_URL`, поэтому сборка портала открывается по `/sprite-forge-living-map/`.
