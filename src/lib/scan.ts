// Общие типы анализа фото: сервер (/api/analyze) и клиент (/scan).
import { PLANTS, TREE_SPECIES, type Month } from "./species";

export type ObjKind = "tree" | "shrub" | "flowers" | "grass";

export interface ScanObject {
  label: string;
  species: string; // ключ из базы (TREE_SPECIES или PLANTS) или "other"
  kind: ObjKind;
  state: string;
  blooming: boolean;
  value: 0 | 1 | 2 | 3;
  bloom: Month[];
  box: [number, number, number, number]; // % кадра: x, y, w, h
  confidence: number; // 0..1
}

export interface ScanResult {
  scene: string;
  greenShare: number;
  objects: ScanObject[];
  emptyMonths: Month[];
  verdict: string;
  recommend: { plants: string[]; text: string };
}

export interface AnalyzeResponse {
  mode: "ai" | "demo";
  model?: string;
  reason?: string;
  result: ScanResult;
  /** Баллы считает только сервер, по правилам из lib/points.ts. За пример — 0. */
  points: { total: number; reason: string };
  /** Фото и распознавания сохранены в базу наблюдений (с согласия жителя). */
  saved?: boolean;
  /** Почему баллов нет: тот же файл, то же место, дневной лимит. */
  duplicate?: "same_file" | "same_place" | "daily_limit";
  location?: { lat: number; lng: number; inDistrict: boolean; cell?: number };
}

/** За пример сканирования баллы не начисляются. */
export const NO_POINTS = { total: 0, reason: "пример, без баллов" };

/** Фото для примера сканирования (реальная улица Алматы, фото команды). */
export const DEMO_PHOTO = "/media/img/scan-5.webp";

/** Пример сканирования фото DEMO_PHOTO. Показывается без ключа ИИ. Рамки размечены по этому фото. */
export const DEMO_RESULT: ScanResult = {
  scene: "Улица в центре Алматы: старый тополь у дороги, карагачи вдоль тротуара, жилой дом",
  greenShare: 41,
  objects: [
    { label: "Тополь", species: "topol", kind: "tree", state: "старый, обрезан", blooming: false, value: 0, bloom: [4], box: [31, 26, 47, 50], confidence: 0.92 },
    { label: "Карагач", species: "karagach", kind: "tree", state: "здоров", blooming: false, value: 0, bloom: [3, 4], box: [0, 42, 30, 34], confidence: 0.84 },
    { label: "Карагач", species: "karagach", kind: "tree", state: "здоров", blooming: false, value: 0, bloom: [3, 4], box: [79, 35, 21, 35], confidence: 0.81 },
  ],
  emptyMonths: [5, 6, 7, 8, 9, 10],
  verdict: "Зелени много, но это тополь и карагачи: тень есть, а корма для пчёл нет с мая по октябрь.",
  recommend: { plants: ["sofora", "issop", "ehinaceya"], text: "Вдоль тротуара посадить софору, на газоне иссоп и эхинацею, чтобы закрыть лето и осень." },
};

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const KINDS: ObjKind[] = ["tree", "shrub", "flowers", "grass"];
const clamp = (v: unknown, a: number, b: number, d = a) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d;
};

/**
 * Приводит ответ модели к нашему формату. Ценность и месяцы цветения для известных видов
 * берём из нашей базы, а не из ответа модели: так цифры воспроизводимы.
 */
export function normalizeScan(raw: unknown): ScanResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  const objs = Array.isArray(r.objects) ? r.objects.slice(0, 8) : [];
  // объект неизвестного типа отбрасываем, а не считаем деревом: иначе искажаются статистика и баллы
  const objects: ScanObject[] = objs.filter((o) => KINDS.includes(String((o as Record<string, unknown> | null)?.kind) as ObjKind)).map((o) => {
    const x = (o ?? {}) as Record<string, unknown>;
    const species = String(x.species ?? "other");
    const tree = TREE_SPECIES[species];
    const plant = PLANTS.find((p) => p.id === species);
    const box = Array.isArray(x.box) && x.box.length === 4 ? x.box.map((v) => clamp(v, 0, 100)) : [0, 0, 0, 0];
    if (box[0] + box[2] > 100) box[2] = 100 - box[0];
    if (box[1] + box[3] > 100) box[3] = 100 - box[1];
    const kind = x.kind as ObjKind;
    const bloomRaw = Array.isArray(x.bloom_months) ? x.bloom_months.map(Number).filter((m) => Number.isInteger(m) && MONTHS.includes(m)) : [];
    return {
      label: String(x.label ?? tree?.name ?? plant?.name ?? "Растение").slice(0, 60),
      species: tree || plant ? species : "other",
      kind,
      state: String(x.state ?? "").slice(0, 40),
      blooming: x.blooming === true, // строка "false" не должна стать true
      // для видов из базы ценность берём из базы; догадке ИИ о незнакомом виде доверяем не больше «низкой»
      value: (tree ? tree.value : plant ? plant.value : Math.min(1, Math.round(clamp(x.pollinator_value, 0, 3, 0)))) as 0 | 1 | 2 | 3,
      bloom: (tree ? tree.bloom : plant ? plant.bloom : bloomRaw) as Month[],
      box: box as ScanObject["box"],
      confidence: clamp(x.confidence, 0, 1, 0.7),
    };
  });
  const rec = (r.recommend ?? {}) as Record<string, unknown>;
  return {
    scene: String(r.scene ?? "").slice(0, 200),
    greenShare: Math.round(clamp(r.green_share, 0, 100)),
    objects,
    emptyMonths: (Array.isArray(r.empty_months) ? [...new Set(r.empty_months.map(Number).filter((m) => Number.isInteger(m) && m >= 3 && m <= 10))].sort((a, b) => a - b) : []) as Month[],
    verdict: String(r.verdict ?? "").slice(0, 300),
    recommend: {
      plants: (Array.isArray(rec.plants) ? rec.plants.map(String) : []).filter((id) => PLANTS.some((p) => p.id === id)).slice(0, 3),
      text: String(rec.text ?? "").slice(0, 400),
    },
  };
}
