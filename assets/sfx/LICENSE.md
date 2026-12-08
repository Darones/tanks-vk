# Звуки интерфейса — лицензии и происхождение

Все 10 файлов в этой папке — производные (обрезанные и нормализованные) записи из бесплатных
паков **Kenney** под лицензией **CC0 1.0 Universal (Public Domain Dedication)**.
Атрибуция не обязательна, но приятна: «Audio: Kenney (www.kenney.nl)».

## Источники (скачано 08.12.2026)

| Пак | Страница | Файл | Лицензия |
|---|---|---|---|
| Interface Sounds 1.0 | https://kenney.nl/assets/interface-sounds | `kenney_interface-sounds.zip` (834 536 Б) | CC0 1.0 |
| RPG Audio | https://kenney.nl/assets/rpg-audio | `kenney_rpg-audio.zip` (964 837 Б) | CC0 1.0 |
| Impact Sounds 1.0 | https://kenney.nl/assets/impact-sounds | `kenney_impact-sounds.zip` (800 850 Б) | CC0 1.0 |

Ссылки на скачивание выдаются сайтом в виде подписанных URL (эндпоинт `https://kenney.nl/download-link/<id>`),
поэтому прямые ссылки одноразовые; стабильные адреса — страницы паков выше.

## Текст лицензии (как в `License.txt` паков)

```
License: (Creative Commons Zero, CC0)
http://creativecommons.org/publicdomain/zero/1.0/

This content is free to use in personal, educational and commercial projects.
Support us by crediting Kenney or www.kenney.nl (this is not mandatory)
```

CC0 1.0 Universal — полный отказ от прав в объёме, допускаемом законом:
https://creativecommons.org/publicdomain/zero/1.0/legalcode

## Файл → исходник в паке

| Итоговый файл | Пак | Исходное имя | Роль в игре |
|---|---|---|---|
| `click.ogg` | Interface Sounds | `tick_004.ogg` | клик кнопки |
| `hover.ogg` | Interface Sounds | `tick_002.ogg` (−12 дБ) | тихий тик наведения (ПК) |
| `confirm.ogg` | Interface Sounds | `confirmation_001.ogg` | подтверждение / покупка |
| `cancel.ogg` | Interface Sounds | `close_001.ogg` | отмена / закрытие окна |
| `back.ogg` | Interface Sounds | `back_001.ogg` | возврат назад |
| `coin.ogg` | RPG Audio | `handleCoins2.ogg` | монеты / награда |
| `star.ogg` | Interface Sounds | `confirmation_002.ogg` | звезда / достижение |
| `error.ogg` | Interface Sounds | `error_001.ogg` | не хватает монет / ошибка |
| `toggle.ogg` | Interface Sounds | `toggle_004.ogg` | переключатель / тумблер |
| `impact-metal.ogg` | Impact Sounds | `impactMetal_light_002.ogg` | металлический удар (рикошет) |

## Обработка

Единый конвейер для всех файлов (`ffmpeg`):

1. обрезка тишины по краям: `silenceremove` с порогом **−45 dB**, запас 5 мс;
2. нормализация пика до **−3 dBFS** (для `error.ogg` и `impact-metal.ogg` чуть ниже —
   чтобы после перекодирования не выйти за −1 dBFS, у Vorbis бывает inter-sample перегруз);
3. `hover.ogg` дополнительно −12 дБ (наведение должно быть почти неслышным);
4. микс в **моно, 44.1 кГц**, кодек **Vorbis (OGG) 96 kbps**, метаданные срезаны.

Проверка (ffprobe): пик по сэмплам ≤ −2.9 dBFS, true peak ≤ −2.8 dBTP у всех файлов — клиппинга нет.
