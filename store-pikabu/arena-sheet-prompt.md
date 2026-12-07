# Арены одной генерацией — задача на 08.12.2026

Нужен **один** лист 3×3 (2048×2048 или больше), в каждой ячейке — только земля для одной арены. Ничего не генерировать отдельно.

## Промпт (копировать целиком)

```
Hand-drawn tabletop war game terrain seen from DIRECTLY ABOVE, like a board game map, no perspective. Muted khaki and warm sand palette with rust accents, thick dark ink outlines, paper texture, soft watercolour shading.

A terrain sheet in a strict 3 columns x 3 rows grid, equal square cells, nothing crossing cell borders, no text, no letters, no numbers, no logos, no watermarks, no people, no tanks, no vehicles, no crates, no barrels, no sandbags, no walls, no buildings — ground and terrain only.

Cells, left to right, top to bottom:
1 a wide shallow river crossing the cell horizontally with a stone road bridge crossing it from top to bottom, sandy banks;
2 a gravel railway bed running horizontally through the middle with two steel rails and wooden sleepers, dry grass strips above and below;
3 abandoned factory concrete floor with large cracked slabs, faded safety lines, dust and debris;
4 cracked concrete platform floor with rust stains and oil puddles, faded markings, gravel edges;
5 rocky mountain ground with a narrow dirt road winding through, loose stones, fog drifting at the edges;
6 cratered dirt field with round shell craters and soft shadows, churned earth, dry grass patches;
7 trampled dirt ground at dawn with long soft shadows, dry grass tufts, warm low light from the right;
8 trampled dry field on a low hill with dirt paths crossing, patches of grass and bare earth, scattered stones;
9 wide open dirt and gravel ground with tyre tracks and dry grass tufts, calm empty terrain.

Every cell is a separate battlefield terrain, same palette and line weight, no objects standing on the ground.
```

## Что дальше делает агент

1. Нарезать 9 ячеек, для каждой — кроп 10:7, 1400×980, JPEG q85, `assets/art/arena-NN.jpg`.
2. Порядок ячеек → секторы: 1→4, 2→5, 3→8, 4→6, 5→7, 6→9, 7→10, 8→3, 9→1 (арену 1 можно оставить уже готовую, если новая хуже).
3. Проверить углы на водяной знак (срез 3–4%), собрать превью 1000×700.
4. Перетюнить `MAPS` по карточкам секторов: вода/мост, рельсы, бетон, воронки, кольцо мешков.
5. Пересъёмка скриншотов 720×1280 и заполнение карточки `1159`.
