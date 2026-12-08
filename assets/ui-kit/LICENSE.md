# Лицензии UI-кита

Ассеты в этой папке собраны из двух бесплатных наборов. Оба разрешают коммерческое
использование, оба запрещают перепродажу и раздачу самих ассетов.

Исходные архивы в репозиторий не входят. Ниже — авторы, ссылки и точные формулировки.

---

## 1. Free Fantasy RPG Jam Kit

- **Автор:** Bleep Depot (ahustga) — <https://ahustga.itch.io/>
- **Страница:** <https://ahustga.itch.io/fantasy-rpg-jam-kit>
- **Версия:** 1.0.0 (3 декабря 2026), файл `fantasy-rpg-jam-kit-png-1x.zip`
- **Лицензия:** собственная, бесплатная для игр (не CC0)

Точная формулировка со страницы:

> "Free to use in any game, jam entries and commercial games included, modified or
> not. Credit is welcome but not required. Do not resell or share the assets
> themselves."

Точная формулировка из `LICENSE.txt` архива:

> "You may use these graphics, icons, scripts and themes in any number of commercial
> or non-commercial games (game jam entries included), apps and videos, modified or
> unmodified, without credit (credit is appreciated).
> You may NOT resell or redistribute the assets themselves, on their own or as part
> of another asset pack, UI kit, icon pack, template or mockup."

Из набора взяты: пергаментная панель, деревянный фон, кнопка в 4 состояниях,
слоты, полоса здоровья, 6 иконок тушью 64 px. Границы 9-slice — из `nine_slice.json`
набора (40 px панель, 24 кнопка, 20 слот, 15/13 полосы; в них входит 10 px мягкого края).

Шрифты из архива (IM Fell English, UnifrakturMaguntia) — **SIL Open Font License 1.1**,
их можно класть в игру, но в этом ките они не используются и не копировались.

## 2. Kenney UI Pack – Adventure

- **Автор:** Kenney — <https://kenney.nl/>
- **Страница:** <https://kenney.nl/assets/ui-pack-adventure>
- **Версия:** 1.1 (13.08.2024), файл `kenney_ui-pack-adventure.zip`
- **Лицензия:** CC0 1.0 Universal (public domain dedication)
  — <https://creativecommons.org/publicdomain/zero/1.0/>

Точная формулировка из `License.txt` архива:

> "License: (Creative Commons Zero, CC0)
> http://creativecommons.org/publicdomain/zero/1.0/
>
> You can use this content for personal, educational, and commercial purposes.
>
> Support by crediting 'Kenney' or 'www.kenney.nl' (this is not a requirement)"

CC0 не требует указания автора, но мы его указываем: **Kenney (www.kenney.nl)**.

Из набора взяты: кремовая 9-patch панель (`panel_brown`), скроллбар
(`scrollbar_brown` + `panel_grey_dark` как трек), полосы прогресса
(`progress_red`, `progress_red_border`), кольцо миникарты, буквы компаса,
стрелки и точки для карты.

---

## Что можно

- Использовать в игре «Танковый Рубеж», в том числе в коммерческой, на VK / OK / Пикабу.
- Менять: перекрашивать, обрезать, собирать композиты (мы так и сделали).
- Не указывать авторов (но указание приветствуется).

## Что нельзя

- **Перепродавать или раздавать сами PNG** — отдельно или в составе другого
  ассет-пака, UI-кита, иконочного пака, шаблона или мокапа. Это прямо запрещено
  лицензией itch-набора; для CC0-части это не запрещено юридически, но мы
  придерживаемся того же правила, чтобы не размывать статус папки.
- Выкладывать папку `assets/ui-kit/` как «бесплатный UI-кит» на itch.io, GitHub
  или в каталоги ассетов.
- Указывать автором кита кого-то, кроме Bleep Depot и Kenney.

## Что изменено по сравнению с исходниками

- Все PNG приведены к палитре игры (`#E8DCC0` песок, `#6B7A4F` хаки, `#2B2F26`
  чернила, `#C0553A` ржавчина, `#E0B800` золото), обрезаны по alpha-bbox с полем
  2 px, сохранены как RGBA.
- В пергаментную и деревянную панели добавлены 4 гвоздя (рисованы кодом).
- `panel-wood.png` — композит: деревянный фон набора + силуэт пергаментной панели.
- `compass.png` — композит из четырёх букв Kenney (N/E/S/W) и рисованных засечек.
- `scroll-track.png` — `panel_grey_dark` Kenney, перекрашен в тёмный жёлоб.
- 2x-версии ассетов itch-набора получены апскейлом (в архиве только 1x);
  у Kenney 2x взят из папки `Double`.

## Фон превью

`shots/ui-kit-preview.png` собран на `assets/art/arena-01.jpg` (арт проекта).
Подписи набраны Segoe UI — системным шрифтом игры; шрифты из наборов в игру не добавлены.
