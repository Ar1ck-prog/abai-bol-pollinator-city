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
  points: { base: number; perObject: number; whiteSpot: boolean; total: number };
  location?: { lat: number; lng: number; inDistrict: boolean; cell?: number };
}

/** Баллы: +10 за фото, +5 за каждое распознанное дерево или куст, ×2 в «белом пятне». */
export function scorePoints(objects: ScanObject[], whiteSpot: boolean) {
  const per = objects.filter((o) => o.kind === "tree" || o.kind === "shrub").length * 5;
  const total = (10 + per) * (whiteSpot ? 2 : 1);
  return { base: 10, perObject: per, whiteSpot, total };
}

/** Пример сканирования (та же улица, что в иллюстрации «до»). Показывается без ключа ИИ. */
export const DEMO_RESULT: ScanResult = {
  scene: "Улица в центре Алматы: арык, ряд деревьев вдоль тротуара, вид на горы",
  greenShare: 38,
  objects: [
    { label: "Тополь", species: "topol", kind: "tree", state: "здоров", blooming: false, value: 0, bloom: [4], box: [10, 18, 7.5, 59.5], confidence: 0.91 },
    { label: "Карагач", species: "karagach", kind: "tree", state: "здоров", blooming: false, value: 0, bloom: [3, 4], box: [25.6, 37.8, 16.2, 39.6], confidence: 0.88 },
    { label: "Тополь", species: "topol", kind: "tree", state: "здоров", blooming: false, value: 0, bloom: [4], box: [50, 18, 7.5, 59.5], confidence: 0.9 },
    { label: "Карагач", species: "karagach", kind: "tree", state: "сухие ветки", blooming: false, value: 0, bloom: [3, 4], box: [65.5, 30.2, 17.5, 47.1], confidence: 0.84 },
    { label: "Акация белая", species: "akaciya", kind: "tree", state: "цветёт", blooming: true, value: 3, bloom: [5, 6], box: [82.5, 35.1, 17.2, 42.2], confidence: 0.86 },
  ],
  emptyMonths: [7, 8, 9, 10],
  verdict: "Деревьев много, но корм для пчёл есть только в мае–июне, а один карагач сохнет.",
  recommend: { plants: ["sofora", "issop", "ehinaceya"], text: "Заменить сухой карагач на софору, вдоль арыка посадить иссоп и эхинацею, чтобы закрыть июль–сентябрь." },
};

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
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
  const objects: ScanObject[] = objs.map((o) => {
    const x = (o ?? {}) as Record<string, unknown>;
    const species = String(x.species ?? "other");
    const tree = TREE_SPECIES[species];
    const plant = PLANTS.find((p) => p.id === species);
    const box = Array.isArray(x.box) && x.box.length === 4 ? x.box.map((v) => clamp(v, 0, 100)) : [0, 0, 0, 0];
    if (box[0] + box[2] > 100) box[2] = 100 - box[0];
    if (box[1] + box[3] > 100) box[3] = 100 - box[1];
    const kind = (["tree", "shrub", "flowers", "grass"].includes(String(x.kind)) ? x.kind : "tree") as ObjKind;
    const bloomRaw = Array.isArray(x.bloom_months) ? x.bloom_months.map(Number).filter((m) => MONTHS.includes(m)) : [];
    return {
      label: String(x.label ?? tree?.name ?? plant?.name ?? "Растение").slice(0, 60),
      species: tree || plant ? species : "other",
      kind,
      state: String(x.state ?? "").slice(0, 40),
      blooming: Boolean(x.blooming),
      value: (tree ? tree.value : plant ? plant.value : clamp(x.pollinator_value, 0, 3, 0)) as 0 | 1 | 2 | 3,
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
    emptyMonths: (Array.isArray(r.empty_months) ? r.empty_months.map(Number).filter((m) => m >= 3 && m <= 10) : []) as Month[],
    verdict: String(r.verdict ?? "").slice(0, 300),
    recommend: {
      plants: (Array.isArray(rec.plants) ? rec.plants.map(String) : []).filter((id) => PLANTS.some((p) => p.id === id)).slice(0, 3),
      text: String(rec.text ?? "").slice(0, 400),
    },
  };
}
