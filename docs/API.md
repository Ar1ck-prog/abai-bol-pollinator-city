# Контракт фронт ↔ бэк

Фронт (Арлан) пока работает на моках с этими же типами, бэк (Сункар) отдаёт ровно такие ответы. Если что-то меняется, меняем сначала этот файл. Те же типы в коде: `src/lib/types.ts`.

## Типы

```ts
type Source = "citizen" | "mapillary" | "drone" | "satellite";
type PlantKind = "tree" | "shrub" | "flowers" | "grass";

interface Detection {
  id: string;
  plantId: string;          // id из /api/plants (data/plants.json)
  species: string;          // "Липа мелколистная"
  speciesLatin?: string;    // "Tilia cordata"
  kind: PlantKind;
  blooming: boolean;        // цветёт на фото
  bloomMonths: number[];    // 1..12, из базы растений
  pollinatorValue: 0 | 1 | 2 | 3; // 0 бесполезно для пчёл, 3 отличный медонос
  confidence: number;       // 0..1
}

interface Photo {
  id: string;
  url: string;
  lat: number;
  lng: number;
  takenAt: string;          // ISO
  source: Source;
  detections: Detection[];
  userId?: string;
}

interface Zone {
  id: string;               // id ячейки H3, разрешение 10 (~66 м)
  polygon: [number, number][]; // [lng, lat], кольцо замкнуто
  score: number;            // 0..100, чем ниже, тем хуже для опылителей
  greenness: number;        // 0..1, из NDVI Sentinel-2
  plantsCount: number;
  bloomByMonth: number[];   // 12 чисел (индекс 0 = январь): сколько полезных для пчёл растений цветёт
  distanceToGreenM: number; // до ближайшей зелёной ячейки (greenness ≥ 0.5)
  problem: string;          // одна фраза, почему зона плохая
}

interface Plant {
  id: string;
  name: string;
  latin: string;
  kind: PlantKind;
  bloomMonths: number[];
  sun: "full" | "partial" | "shade";
  water: "low" | "medium" | "high";
  pollinatorValue: 0 | 1 | 2 | 3; // 0 — только у видов, которые ИИ распознаёт, но мы не советуем (тополь, карагач…)
  native: boolean;          // местный вид для Алматинской области
  recommend: boolean;       // можно советовать к посадке
  image?: string;           // "/plants/lipa.jpg", авторы фото: /plants/credits.json
  note?: string;            // короткое описание
}

interface Recommendation {
  zoneId: string;
  plants: { plant: Plant; reason: string }[]; // до 4, пустой массив — зоне ничего не нужно
  coveredMonths: number[];  // какие месяцы закроет цветением после посадки
  newScore: number;         // прогноз оценки зоны после посадки
}

interface UploadResult {
  photo: Photo;
  pointsEarned: number;
  totalPoints: number;
  duplicate?: "same_file" | "same_place" | "daily_limit"; // почему баллов 0
}
```

## Эндпоинты

| Метод | Путь | Ответ |
| --- | --- | --- |
| GET | `/api/photos?bbox=minLng,minLat,maxLng,maxLat` | `Photo[]` (до 500, свежие первыми; площадь bbox ≤ 0.05°²) |
| POST | `/api/photos` (multipart: `file`, `lat`, `lng`, необязательно `takenAt` ISO) | `UploadResult`, 201 (200 если тот же файл уже был) |
| GET | `/api/zones?month=1..12` | `Zone[]` (без month — текущий месяц; `&problem=1` — только score < 50, худшие первыми) |
| GET | `/api/zones/:id/recommendations?month=1..12` | `Recommendation` |
| GET | `/api/plants` | `Plant[]` (`?recommend=1` — только то, что советуем сажать) |
| GET | `/api/me` | `{ id, name, points, photosCount }` |

Статичный слой озеленённости лежит в `public/data/greenness.geojson` (FeatureCollection, у каждой ячейки `properties: { id, ndvi, greenness }`).

## Авторизация

Фронт логинит пользователя через Supabase Auth (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`) и передаёт токен в заголовке:

```
Authorization: Bearer <session.access_token>
```

- `POST /api/photos` без токена работает, но баллы не начисляются (`pointsEarned: 0`, `totalPoints: 0`).
- `/api/me` без токена — 401.

## Ошибки

Всегда `{ "error": "текст для пользователя" }` и HTTP-статус:

| Статус | Когда |
| --- | --- |
| 400 | неверные параметры: нет файла, координаты вне Алматы, плохой bbox или month |
| 401 | нужен вход / токен истёк |
| 404 | нет такой зоны |
| 413 | фото больше 8 МБ |
| 415 | не JPEG/PNG/WebP/HEIC (проверяется по содержимому файла) |
| 422 | на фото нет улицы с растениями (селфи, скриншот) |
| 503 | на сервере не заданы ключи Supabase |

## Баллы (`src/lib/points.ts`)

- 5 баллов за фото, на котором ИИ нашёл растения; 1 — если не нашёл.
- +3 за каждый цветущий медонос (pollinatorValue ≥ 2), максимум +9.
- +5 за первое фото в этой ячейке сетки.
- Не больше 25 за одно фото.
- Защита от накруток: тот же файл (sha256) — 0 баллов и без повторного вызова ИИ; то же место (< 15 м) за 24 ч — 0; больше 20 фото с баллами за сутки — 0. Фото при этом сохраняется. Начисление атомарное, одно на фото (`award_points` в `supabase/schema.sql`).
