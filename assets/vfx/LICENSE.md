# VFX-ассеты — источники и лицензия

Все файлы в этой папке — производные (ресайз + перекраска в палитру игры) от бесплатных
паков Kenney. Оба пака распространяются по **CC0 1.0 Universal (Public Domain Dedication)**:
можно использовать в личных и коммерческих проектах, указывать автора не обязательно
(но приятно).

| Пак | Автор | Версия | Лицензия | Ссылка |
|---|---|---|---|---|
| Smoke Particles | Kenney Vleugels (kenney.nl) | — | CC0 1.0 | https://kenney.nl/assets/smoke-particles |
| Particle Pack | Kenney Vleugels (kenney.nl) | 1.1 | CC0 1.0 | https://kenney.nl/assets/particle-pack |

Текст лицензии: https://creativecommons.org/publicdomain/zero/1.0/

Атрибуция, которую мы всё же даём (не обязательна):
`VFX: Kenney (kenney.nl), CC0`.

---

## Что откуда взято

Пути в столбце «исходник» — внутри архива соответствующего пака.

### `explosion/` — 8 кадров, 128×128, один цикл ≈ 0.5 с

| Наш файл | Исходник |
|---|---|
| explosion/frame-00.png | smoke-particles → `PNG/Explosion/explosion00.png` |
| explosion/frame-01.png | smoke-particles → `PNG/Explosion/explosion01.png` |
| explosion/frame-02.png | smoke-particles → `PNG/Explosion/explosion02.png` |
| explosion/frame-03.png | smoke-particles → `PNG/Explosion/explosion04.png` |
| explosion/frame-04.png | smoke-particles → `PNG/Explosion/explosion03.png` |
| explosion/frame-05.png | smoke-particles → `PNG/Explosion/explosion05.png` |
| explosion/frame-06.png | smoke-particles → `PNG/Explosion/explosion06.png` |
| explosion/frame-07.png | smoke-particles → `PNG/Explosion/explosion08.png` |

Исходные кадры пака — варианты формы облака, а не готовый рост. Поэтому динамика
собрана кривой масштаба (0.46 → 1.06) и затуханием: первые кадры яркое ядро,
к 06–07 остывает в дым (перекраска в `ASH`-рампу, альфа падает до 0.46).
Форма кадров чередуется, чтобы взрыв не выглядел как «пульсация одного пятна».

### `smoke/` — 6 кадров, 128×128

| Наш файл | Исходник |
|---|---|
| smoke/frame-00.png | smoke-particles → `PNG/Black smoke/blackSmoke04.png` |
| smoke/frame-01.png | smoke-particles → `PNG/Black smoke/blackSmoke09.png` |
| smoke/frame-02.png | smoke-particles → `PNG/Black smoke/blackSmoke12.png` |
| smoke/frame-03.png | smoke-particles → `PNG/Black smoke/blackSmoke16.png` |
| smoke/frame-04.png | smoke-particles → `PNG/Black smoke/blackSmoke20.png` |
| smoke/frame-05.png | smoke-particles → `PNG/Black smoke/blackSmoke24.png` |

Исходник нейтрально-серый; перекрашен в серо-бурую (taupe) рампу без зелёного оттенка,
масштаб 0.55 → 1.06, альфа 1.0 → 0.58 (последний кадр растворяется).

### `sparks/` — 4 кадра, 64×64

| Наш файл | Исходник |
|---|---|
| sparks/frame-00.png | particle-pack → `PNG (Transparent)/star_02.png` |
| sparks/frame-01.png | particle-pack → `PNG (Transparent)/star_07.png` |
| sparks/frame-02.png | particle-pack → `PNG (Transparent)/star_01.png` |
| sparks/frame-03.png | particle-pack → `PNG (Transparent)/star_06.png` |

Четырёхлучевые блики (звёзды), не дуги: `spark_01…07` — это электрические разряды,
а `star_03` — кольцо, `star_05` — размытое пятно, они не читаются как искры на 64 px.
Кадры: мелкий блик → пик → спад → затухание.

### `muzzle/` — 3 кадра, 64×64

| Наш файл | Исходник |
|---|---|
| muzzle/frame-00.png | smoke-particles → `PNG/Flash/flash00.png` |
| muzzle/frame-01.png | smoke-particles → `PNG/Flash/flash01.png` |
| muzzle/frame-02.png | smoke-particles → `PNG/Flash/flash04.png` |

Радиальная вспышка (а не направленный факел), чтобы её можно было крутить по стволу
без привязки к углу. Исходник почти белый — приглушён по яркости с гаммой, поэтому
края уходят в золото/оранжевый, а в центре остаётся кремовое ядро.

### `trail.png` — 32×32

| Наш файл | Исходник |
|---|---|
| trail.png | particle-pack → `PNG (Transparent)/smoke_01.png` |

Мягкое облачко для следа ракеты: перекрашено в бурый, альфа поднята ×1.35, чтобы
одиночная текстура читалась на 32 px, но не была плотной (след набирается наложением).

---

## Как обработано

- Все кадры: `RGBA`, фон полностью прозрачный, объект откадрирован по содержимому
  и вписан в центр канваса без обрезки (проверено: ни один кадр не касается края).
- Перекраска — не «покрасить сверху», а **отображение яркости в рампу палитры** игры
  (`--rust #C0553A`, `--gold #E0B800`, `--paper #F5EFE0`, `--sand #E8DCC0`), альфа-канал
  не меняется, поэтому мягкие края и градиенты сохранены.
- Огонь: тёмный уголёк → rust → оранжевый → золото → почти бумажный белый.
- Дым: серо-бурый (54,47,39 → 196,181,153).
- Ресайз LANCZOS; для тонких спрайтов (искры, вспышка) альфа дополнительно
  подтянута гаммой, чтобы они не «мылились» при уменьшении с 512 px.
- Прозрачность затухающих кадров «запечена» в альфу — можно рисовать без
  дополнительного `globalAlpha`.

## Проверка

`shots/vfx-strip.png` — все кадры в ряд на песке `#E8DCC0` (нативный размер + зум 1.75×).
