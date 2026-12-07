# Арт-ассеты кампании «Побег из окружения»

Стиль: «жестяные игрушечные танки» (DESIGN.md, раздел 13) — песок `#E8DCC0`, хаки `#6B7A4F`, тёмный `#2B2F26`, ржавый `#C0553A`, золото `#E0B800`, бумага `#F5EFE0`.

## Как сгенерировано

GigaChat API, модель `GigaChat-2`, скрипт `C:\Users\Professional\.config\gigachat\generate_image.py` из корня проекта:

```powershell
python "C:\Users\Professional\.config\gigachat\generate_image.py" "<prompt>" --out "assets/art/_raw/<name>.jpg"
```

GigaChat отдаёт 1024×1024 JPG. Дальше пост-обработка (PIL):

- фоны — вырезка полосы 16:9 по вертикальному якорю и апскейл до 1920×1080 + лёгкий sharpen;
- миниатюры секторов — квадрат 768×768;
- текстуры — процедурные, периодический шум (numpy + PIL), без GigaChat: швов нет по построению.

Пути к сырым JPG не коммитятся: `assets/art/_raw/` — рабочая папка, её можно удалить. Сейчас она перенесена в `backups/art-src/_raw/`, в `assets/art/` её больше нет.

## Оптимизация под мобайл (2026-12-07)

- фоны поставляются в .jpg (q82–85, на практике q85, 1600×900); исходные PNG — в `backups/art-src`; пересжатие — `tools/optimize_art.py`;
- миниатюры секторов тоже в .jpg: `sector-01.jpg` 512×512 q85 (61 КБ против 731 КБ PNG), оригинал — в `backups/art-src/sector-01.png`;
- текстуры остаются PNG (нужна бесшовность и отсутствие артефактов на панелях); `tex-sand.png` уменьшена до 704×704, шов проверен скриптом (0.46 / 0.53 уровня серого на стыке — не видно);
- папки `_raw` в поставляемой папке нет: сырые JPG перенесены в `backups/art-src/_raw/`;
- `python tools/optimize_art.py --check` печатает текущие веса, `--dry-run` — только отчёт без изменений.

## Общий стиль-суффикс (добавляется к каждому промпту)

```
hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies
```

## Промпты

### `menu-bg.png`

```Wide panoramic battlefield diorama seen from a slightly high top-down angle. One small tin toy tank sits in the lower middle on pale beige sand. Wooden toy crates and sandbag barricades stand along the left and right edges only. A large smooth empty sand area fills the center and the whole upper part. All important details stay inside the middle horizontal band, empty margins at the very top and bottom.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `map-bg.png`

```Hand-drawn paper campaign map from directly above. Aged cream paper, one dusty dirt road running from the left edge to the right edge, small sketched hills, pine groves, a winding river, tiny toy tank marks and rubber stamps, pencil and ink lines, stained paper, no geography of any real country.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `shop-bg.png`

```Interior of a tin toy hangar workshop. A tin toy tank stands in the middle-right under a warm hanging lamp, wooden workbench with tools and paint cans on the right, clean empty concrete floor on the left half, tin roof beams above, warm dusty light.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `victory-bg.png`

```Silhouette of a tin toy tank standing on a low hill at sunset, seen from behind and slightly above, warm orange and gold sky, distant muted fields and a small wooden fence, long soft shadows, calm heroic mood.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-01.png`

```Toy tin hangar interior seen from above: concrete floor, roof beams, repair pit, tank crates and tool boxes. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-02.png`

```Pine marsh crossing seen from above: a log causeway of wooden planks across wet ground, dark puddles, tall pine trees around. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-03.png`

```Old stone windmill with wooden blades in a wheat field, seen from above and slightly to the side, dust road passing by. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-04.png`

```Wooden bridge over a wide slow river, seen from above, sandy banks, wooden posts and beams, shallow water. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-05.png`

```Small railway siding seen from above: two parallel rails, a flatcar, wooden sleepers, a signal post and gravel. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-06.png`

```Fuel depot seen from above: round metal storage tanks, pipes, stacked barrels and a small pump house on packed sand. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-07.png`

```Foggy mountain pass seen from above: rocky slopes, a narrow winding road, low clouds and grey stone. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-08.png`

```Abandoned factory seen from above: broken roof, two brick chimneys, rubble piles and rusted machinery in a yard. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-09.png`

```Minefield seen from above: cratered sand, small warning stakes with cloth strips, coils of barbed wire, scattered stones. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `sector-10.png`

```Final defensive line seen from above: earth barricades, a trench line, wooden anti-tank obstacles and sandbags across the whole area. Tiny toy tank scale, square composition, seen from directly above, single location miniature for a campaign map.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `tex-paper.png`

```Seamless flat texture of aged cream paper, fine visible fibers, very subtle stains and uneven tone, soft warm beige, evenly lit, no objects, no edges, uniform grain.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `tex-sand.png`

```Seamless flat texture of pale beige sand, fine grain and tiny pebbles, soft shadows, even lighting, no objects, uniform pattern.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

### `tex-metal.png`

```Seamless flat texture of tin metal sheet painted olive khaki, subtle scratches, small rust spots, faint dents, even lighting, no objects, uniform pattern.. hand-drawn cozy illustration, tin toy tanks and toy war diorama, thick dark outlines 2-3 px, muted warm palette: sand beige, olive khaki, dark charcoal, rusty orange accent, paper texture, tabletop war game feel, flat soft lighting, no text, no letters, no numbers, no logos, no watermark, no flags, no banners, no insignia, no real countries or armies```

## Статус

GigaChat бесплатный тариф: после 5-й картинки пришёл `HTTP 429 Too Many Requests`, и за 65 минут повторов (каждые 4 минуты) квота не восстановилась. Поэтому готово 8 из 17 файлов, остальные помечены `failed` в `manifest.json` — их надо просто повторить позже теми же промптами.

| файл | статус |
|---|---|
| `menu-bg.png` | ok |
| `map-bg.png` | ok |
| `shop-bg.png` | ok |
| `victory-bg.png` | ok |
| `sector-01.png` | ok |
| `sector-02.png` | failed |
| `sector-03.png` | failed |
| `sector-04.png` | failed |
| `sector-05.png` | failed |
| `sector-06.png` | failed |
| `sector-07.png` | failed |
| `sector-08.png` | failed |
| `sector-09.png` | failed |
| `sector-10.png` | failed |
| `tex-paper.png` | ok |
| `tex-sand.png` | ok |
| `tex-metal.png` | ok |

## Что перегенерировать

- Все файлы со `status: failed` — повторить промпт из раздела выше (GigaChat-2, по одному запросу, после 429 подождать сутки).
- `sector-01.png` и фоны сгенерированы; если композиция не устраивает, правится только якорь кропа в пост-обработке, промпт менять не нужно.
- Текстуры заменяются на GigaChat-выход автоматически при повторной генерации; текущие — процедурные.
- `map-bg.png` — карта вышла скорее «аэрофото» с перспективой, чем плоская бумажная карта; если нужен строго плоский вид сверху, добавить в промпт «flat top-down map, no perspective, orthographic».
