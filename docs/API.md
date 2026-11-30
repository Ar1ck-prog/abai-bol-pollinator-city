# Контракт фронт ↔ бэк

Фронт (Арлан) пока работает на моках с этими же типами, бэк (Сункар) отдаёт ровно такие ответы. Если что-то меняется, меняем сначала этот файл.

## Типы

```ts
type Source = "citizen" | "mapillary" | "drone" | "satellite";
type PlantKind = "tree" | "shrub" | "flowers" | "grass";

interface Detection {
  id: string;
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
  id: string;               // id ячейки сетки (H3)
  polygon: [number, number][]; // [lng, lat]
  score: number;            // 0..100, чем ниже, тем хуже для опылителей
  greenness: number;        // 0..1, NDVI
  plantsCount: number;
  bloomByMonth: number[];   // 12 чисел, сколько растений цветёт в каждом месяце
  distanceToGreenM: number; // до ближайшего зелёного места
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
  pollinatorValue: 1 | 2 | 3;
  native: boolean;          // местный вид для Алматинской области
  image?: string;
}

interface Recommendation {
  zoneId: string;
  plants: { plant: Plant; reason: string }[];
  coveredMonths: number[];  // какие месяцы закроет цветением после посадки
  newScore: number;         // прогноз оценки зоны после посадки
}

interface UploadResult {
  photo: Photo;
  pointsEarned: number;
  totalPoints: number;
}
```

## Эндпоинты

| Метод | Путь | Ответ |
| --- | --- | --- |
| GET | `/api/photos?bbox=minLng,minLat,maxLng,maxLat` | `Photo[]` |
| POST | `/api/photos` (multipart: file, lat, lng) | `UploadResult` |
| GET | `/api/zones?month=1..12` | `Zone[]` |
| GET | `/api/zones/:id/recommendations` | `Recommendation` |
| GET | `/api/plants` | `Plant[]` |
| GET | `/api/me` | `{ id, name, points, photosCount }` |

Статичный слой озеленённости лежит в `public/data/greenness.geojson`.
