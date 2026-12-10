<p align="center">
  <a href="https://hungry-bee-kz.vercel.app"><img src="docs/readme/cover.png" alt="Hungry Bee — карта голодных для пчёл улиц Алматы" width="100%"></a>
</p>

<p align="center">
  <a href="https://hungry-bee-kz.vercel.app"><b>Открыть сайт</b></a>
  &nbsp;·&nbsp;
  <a href="https://hungry-bee-kz.vercel.app/map">Карта</a>
  &nbsp;·&nbsp;
  <a href="https://hungry-bee-kz.vercel.app/report">План для акимата</a>
  &nbsp;·&nbsp;
  <a href="docs/DEMO.md">Сценарий демо</a>
  &nbsp;·&nbsp;
  <a href="docs/API.md">API</a>
</p>

<p align="center">
  <img alt="Abai Bol Hackathon 2026" src="https://img.shields.io/badge/Abai%20Bol%20Hackathon-2026-ffb81c?style=flat-square&labelColor=161614">
  <img alt="Кейс 3" src="https://img.shields.io/badge/кейс%203-Pollinator%20City-ffb81c?style=flat-square&labelColor=161614">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-f4f1ea?style=flat-square&logo=nextdotjs&logoColor=f4f1ea&labelColor=161614">
  <img alt="MapLibre" src="https://img.shields.io/badge/MapLibre_GL-6-f4f1ea?style=flat-square&logo=maplibre&logoColor=f4f1ea&labelColor=161614">
  <img alt="Gemini" src="https://img.shields.io/badge/Gemini-Vision-f4f1ea?style=flat-square&logo=googlegemini&logoColor=f4f1ea&labelColor=161614">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-f4f1ea?style=flat-square&logo=supabase&logoColor=f4f1ea&labelColor=161614">
</p>

---

## Проблема

Центр Алматы выглядит зелёным, но для пчёл он голодный. Подтверждённые медоносы — урюк, яблоня, акация, липа — отцветают к июлю. **С августа по октябрь в центре не цветёт ни один из них**, а тополя, карагачи и хвойные дают тень, но не дают нектара. Дикие пчёлы и шмели летают за кормом примерно на 300 метров: если рядом пусто, они голодают или уходят из города.

## Решение в четырёх шагах

<table>
  <tr>
    <td width="25%" valign="top"><b>1. Находим голодные улицы</b><br><sub>Сетка 80 × 80 м по всему центру: где в каждом месяце пчёлам нечего есть.</sub></td>
    <td width="25%" valign="top"><b>2. Говорим, что сажать</b><br><sub>Для каждой точки — какие медоносы, сколько деревьев в штуках и клумб в м², где именно.</sub></td>
    <td width="25%" valign="top"><b>3. Прокладываем ароматный маршрут</b><br><sub>Соединяем точки так, чтобы шаг для пчелы был не больше 300 м. Пахнут сами цветы, без приманок.</sub></td>
    <td width="25%" valign="top"><b>4. Жители получают баллы</b><br><sub>Фото дерева → ИИ определяет вид → карта точнее, а житель получает баллы.</sub></td>
  </tr>
</table>

**Чего нет у других:** мы не просто показываем проблему на карте, а отдаём акимату готовый план посадок — что, сколько и где сажать — и маршрут, который связывает клумбы в одну кормовую сеть.

## Цифры

| | |
| --- | --- |
| **4 274** | дерева на карте центра (OpenStreetMap) |
| **авг – окт** | три месяца без подтверждённого корма |
| **0 % → 70 %** | доля зелёных клеток, где пчела находит корм в августе, до и после посадок |
| **8 точек · 4,6 км** | ароматный маршрут по центру |
| **11** | маячков-мостиков: клумбы чабреца или иссопа на 2–3 м² там, где точки дальше 300 м |

<sub>Цифры на 10.12.2026. Сайт считает их из одних данных при каждой сборке, ручных чисел в коде нет.</sub>

## Как это выглядит

<table>
  <tr>
    <td width="50%"><img src="docs/readme/home.jpg" alt="Главная: заголовок и окно отчёта"><br><sub><b>Главная.</b> Проблема в одной фразе и календарь цветения.</sub></td>
    <td width="50%"><img src="docs/readme/steps.jpg" alt="Блок «Как работает решение»"><br><sub><b>Решение в 4 шагах</b> и итог «0 % → 70 %».</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/map.jpg" alt="Карта: голодные клетки и ароматный маршрут"><br><sub><b>Карта.</b> Штриховка — клетки без корма в выбранном месяце, янтарная тропа — ароматный маршрут.</sub></td>
    <td width="50%"><img src="docs/readme/point.jpg" alt="Карточка точки посадки"><br><sub><b>Точка посадки.</b> Почему здесь, таблица «что, сколько, закрывает», сосед по маршруту.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/report.jpg" alt="Отчёт для акимата"><br><sub><b>План для акимата.</b> Сводный план посадок по району, скачивается в PDF.</sub></td>
    <td width="50%"><img src="docs/readme/scan.jpg" alt="Скан фото дерева"><br><sub><b>Скан.</b> ИИ находит деревья на фото, отмечает вид и состояние.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/readme/phone-home.jpg" alt="Главная на телефоне" width="30%">
  &nbsp;
  <img src="docs/readme/phone-map.jpg" alt="Карта на телефоне" width="30%">
  &nbsp;
  <img src="docs/readme/phone-point.jpg" alt="Точка посадки на телефоне" width="30%">
</p>
<p align="center"><sub>На телефоне карта во весь экран, панель — шторка снизу.</sub></p>

## Что умеет сайт

| Страница | Что там |
| --- | --- |
| [**/**](https://hungry-bee-kz.vercel.app) | проблема, решение в 4 шагах, год пчелы по месяцам, живая мини-карта маршрута |
| [**/map**](https://hungry-bee-kz.vercel.app/map) | сетка корма по месяцам, деревья по пользе для пчёл, 8 точек посадки, ароматный маршрут, симулятор посадок, сравнение двух месяцев шторкой, 3D, поиск по улицам |
| [**/report**](https://hungry-bee-kz.vercel.app/report) | план посадок для акимата: ключевые цифры, приоритетные точки, сводный план (деревья в штуках, клумбы в м²), PDF |
| [**/scan**](https://hungry-bee-kz.vercel.app/scan) | фото с камеры телефона, геолокация, рамки ИИ вокруг деревьев, таблица растений, баллы |
| [**/plants**](https://hungry-bee-kz.vercel.app/plants) | каталог медоносов с фильтрами: тип посадки, месяц цветения, засухоустойчивость |
| [**/me**](https://hungry-bee-kz.vercel.app/me) | кабинет жителя: баллы, история, бонусы, рейтинг района |
| [**/how**](https://hungry-bee-kz.vercel.app/how) | откуда данные и как считается каждое число на карте |
| **/zone/[id]** | страница точки для соцсетей, со своей картинкой-превью |

## Как это работает

```mermaid
flowchart LR
  OSM["OpenStreetMap<br/>деревья, улицы, парки"] --> GRID
  GBIF["GBIF<br/>подтверждённые виды"] --> GRID
  CIT["Фото жителей<br/>Gemini Vision"] --> GRID
  S2["Sentinel-2<br/>озеленённость NDVI"] --> GRID
  GRID["Сетка 80 × 80 м<br/>корм по месяцам"] --> GAP["Голодные клетки<br/>и разрыв авг–окт"]
  GAP --> REC["8 точек посадки<br/>что, сколько, где"]
  REC --> ROUTE["Ароматный маршрут<br/>шаг ≤ 300 м, маячки"]
  REC --> PLAN["План для акимата<br/>PDF"]
  ROUTE --> PLAN
```

- **Корм в клетке** — сумма пользы цветущих в этом месяце медоносов в радиусе 180 м. Пустая клетка заштрихована: голод виден не только цветом.
- **Точки посадки** выбираются там, где больше всего пустых месяцев и «голодной» зелени, не ближе 400 м друг к другу. Растения подбираются под пустые месяцы конкретной точки.
- **Ароматный маршрут** соединяет точки по порядку; где соседние точки дальше 300 м, ставится маячок-мостик.
- **Связность** — доля зелёных клеток, откуда пчела в выбранном месяце долетает до корма не дальше 300 м. Её мы показываем как «0 % → 70 %».

Подробно, с формулами — на странице [«Как работает»](https://hungry-bee-kz.vercel.app/how).

## Честно о данных

| Слой | Откуда | Статус |
| --- | --- | --- |
| Положения 4 274 деревьев, улицы, парки | OpenStreetMap | реальные |
| Виды деревьев | наблюдения GBIF и фото жителей | реальные, но подтверждены только у 29 деревьев |
| Озеленённость сверху | Sentinel-2, снимок 03.07.2025 | реальные |
| Распознавание фото | Gemini Vision через наш сервер | реальный ИИ |
| Точки посадки, маршрут, объёмы | расчёт по карте | план: клумбы ещё не посажены |
| Бонусы партнёров | — | планируем после пилота с акиматом |

Дерево без подтверждённого вида не считается ни полезным, ни бесполезным, поэтому реальный корм в городе может быть больше, чем на карте. Каждое фото жителя это уточняет.

## Технологии

| | |
| --- | --- |
| Сайт | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Карта | MapLibre GL 6 + подложка OpenFreeMap, 3D на deck.gl (грузится только по кнопке) |
| ИИ | Gemini Vision: JSON-схема ответа, цепочка моделей на случай перегрузки, ключ только на сервере |
| База | Supabase (Postgres, хранилище фото, RLS), сетка H3 |
| Данные | OpenStreetMap, GBIF, Sentinel-2 (Earth Search), Mapillary |
| Хостинг | Vercel |

<details>
<summary><b>Запуск у себя</b></summary>

<br>

```bash
git clone https://github.com/Ar1ck-prog/abai-bol-pollinator-city.git
cd abai-bol-pollinator-city
npm install
cp .env.example .env.local   # ключи — по таблице ниже
npm run dev                  # http://localhost:3000
```

Без ключей сайт работает: карта, план и каталог считаются из файлов в репозитории, скан показывает пример.

| Переменная | Зачем |
| --- | --- |
| `GEMINI_API_KEY` | распознавание фото и текст отчёта (только сервер) |
| `GEMINI_MODEL` | модель Gemini, по умолчанию `gemini-3.5-flash` |
| `NEXT_PUBLIC_SITE_URL` | адрес сайта для ссылок и превью |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase для браузера |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase для сервера: фото, баллы |
| `VISION_MOCK` | `1` — не звать Gemini, отдавать тестовый ответ |
| `MAPILLARY_TOKEN` | импорт уличных фото |

Один раз в Supabase: SQL Editor → вставить `supabase/schema.sql` → Run.

| Команда | Что делает |
| --- | --- |
| `npm run dev` | сайт для разработки |
| `npm run build` / `npm start` | прод-сборка и запуск |
| `npm run lint`, `npm run typecheck` | проверки кода |
| `npm test` | логика зон, баллов, маршрута и весь путь фото на тестовой базе |
| `npm run data` | пересобрать слои карты из `data/raw/almaty.json` |
| `npm run data:ndvi` | посчитать озеленённость по снимку Sentinel-2 |
| `npm run import:mapillary -- --limit 50` | загрузить и распознать уличные фото района |

</details>

<details>
<summary><b>Структура проекта</b></summary>

<br>

| Путь | Что там |
| --- | --- |
| `src/app/` | страницы сайта и API (`src/app/api/*`) |
| `src/components/map/` | карта: контроллер MapLibre, 3D, панель, шторка, сравнение месяцев |
| `src/lib/model.ts` | сетка корма, точки посадки, связность — общая для карты, отчёта и симулятора |
| `src/lib/plan.ts` | ароматный маршрут и объёмы посадок |
| `src/lib/gemini.server.ts`, `src/lib/vision.ts` | вызов Gemini: схема ответа, цепочка моделей |
| `src/lib/ingest.ts`, `src/lib/points.ts` | путь фото: проверка, дубли, ИИ, база, баллы, защита от накруток |
| `src/lib/zones.ts`, `src/lib/recommend.ts` | сетка H3 и рекомендации для API |
| `data/` | база растений, деревья из OSM, подтверждённые виды |
| `public/data/` | слои карты в GeoJSON, озеленённость |
| `supabase/schema.sql` | схема базы |
| `scripts/` | подготовка данных и тесты |
| `docs/` | [контракт API](docs/API.md), [сценарий демо](docs/DEMO.md), картинки README |
| `prototype/` | первый прототип, история проекта |

</details>

## Команда

| Кто | Что делал |
| --- | --- |
| **Арлан** | дизайн и фронтенд: сайт, карта, скан, кабинет, отчёт |
| **Сункар** | бэкенд, данные и ИИ: Supabase, распознавание фото, сетка, маршрут, план посадок |
| **Ален** | тестирование, проверка демо, вопросы жюри, интервью |
| **Самихан** | питч, презентация, видео, сдача материалов |

Задачи каждого — в [Issues](https://github.com/Ar1ck-prog/abai-bol-pollinator-city/issues). Коммитим часто и с понятными сообщениями: организаторы могут попросить историю разработки (п. 6.5 регламента).

## Источники и лицензии

Карта и положения деревьев © участники [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL. Подложка — [OpenFreeMap](https://openfreemap.org). Наблюдения видов — [GBIF.org](https://www.gbif.org). Снимки Sentinel-2 — Copernicus через [Earth Search](https://earth-search.aws.element84.com/v1). Фото растений — Wikimedia Commons, автор и лицензия подписаны на каждом снимке на сайте и в `public/plants/credits.json`.

<p align="center"><sub>Abai Bol Hackathon 2026 · кейс 3 «Pollinator City» · Алматы</sub></p>
