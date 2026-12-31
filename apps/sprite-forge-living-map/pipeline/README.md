# Конвейер ассетов

Повтор:

```
python3 apps/sprite-forge-living-map/pipeline/run.py
```

Нужны Python 3, numpy, Pillow и scipy. Скрипты ASF лежат в `pipeline/vendor/agent-sprite-forge` на коммите `b04eff2879d7197150dc0cc62ced638d3f0ddeb8`, лицензия MIT.

`route_media.py resolve --kind image` в среде сборки вернул `no-route`. Базовые слои, кадры пуска и формы тел поэтому процедурные. Дальше вызываются детерминированные стадии:

1. `eight_ways.py show` и `plans_of` для восьми направлений. Три стороны зеркалит `in_mirror`.
2. `eight_ways.breathing` и `pixel_motion.py breath` для покоя.
3. `generate2dsprite.py process` режет лист покоя. `assemble_frames.py` собирает кадры пуска.
4. `hd2d_pictures.height_map` и `normals_of_height` строят глубину и нормали слоёв.
5. `solid_forms.bare`, `chunks_of` и `solid_forms.py break` дают обломки бака. `solid_forms.py turn` даёт целый бак.

Результат: `public/assets/` и `pipeline/manifest.json`.
