// Типы из docs/API.md. Меняем сначала там, потом здесь.

export type Source = "citizen" | "mapillary" | "drone" | "satellite";
export type PlantKind = "tree" | "shrub" | "flowers" | "grass";
export type PollinatorValue = 0 | 1 | 2 | 3;

export interface Detection {
  id: string;
  plantId: string; // id из data/plants.json
  species: string;
  speciesLatin?: string;
  kind: PlantKind;
  blooming: boolean;
  bloomMonths: number[];
  pollinatorValue: PollinatorValue;
  confidence: number;
}

export interface Photo {
  id: string;
  url: string;
  lat: number;
  lng: number;
  takenAt: string;
  source: Source;
  detections: Detection[];
  userId?: string;
}

export interface Zone {
  id: string;
  polygon: [number, number][];
  score: number;
  greenness: number;
  plantsCount: number;
  bloomByMonth: number[];
  distanceToGreenM: number;
  problem: string;
}

export interface Plant {
  id: string;
  name: string;
  latin: string;
  kind: PlantKind;
  bloomMonths: number[];
  sun: "full" | "partial" | "shade";
  water: "low" | "medium" | "high";
  pollinatorValue: PollinatorValue; // 0 есть только у растений, которые ИИ распознаёт, но не рекомендует
  native: boolean;
  recommend: boolean; // можно ли советовать к посадке
  image?: string;
  note?: string;
}

export interface Recommendation {
  zoneId: string;
  plants: { plant: Plant; reason: string }[];
  coveredMonths: number[];
  newScore: number;
}

export interface UploadResult {
  photo: Photo;
  pointsEarned: number;
  totalPoints: number;
  duplicate?: "same_file" | "same_place" | "daily_limit"; // почему баллы не начислены
}

export interface Me {
  id: string;
  name: string;
  points: number;
  photosCount: number;
}
