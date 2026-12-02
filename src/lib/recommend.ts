// Что посадить в зоне: жадно закрываем голодные месяцы растениями из базы.
import { monthsText, PLANTS, SEASON } from "./plants";
import type { Plant, Recommendation } from "./types";
import { FULL_FOOD, HUNGRY, scoreOf, type CellStats } from "./zones";

/** Сколько корма даёт одна посадка: 2 дерева или клумба/газон ~10 м². */
const PLANTING_UNITS = 2;
const MAX_PLANTS = 4;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function recommend(s: CellStats, month = 7): Recommendation {
  const food = [...s.food];
  const shady = s.greenness > 0.65 && s.plantsCount > 12; // под пологом деревьев
  const chosen: { plant: Plant; reason: string }[] = [];
  const kinds = new Map<string, number>();
  const covered = new Set<number>();

  for (let step = 0; step < MAX_PLANTS; step++) {
    // слабые месяцы: сначала голодные, а когда их нет — месяцы с кормом меньше половины нормы
    let weak = SEASON.filter((m) => food[m - 1] < HUNGRY);
    if (!weak.length) weak = SEASON.filter((m) => food[m - 1] < FULL_FOOD / 2);
    if (!weak.length) break;

    let best: Plant | null = null, bestGain = 0, bestMonths: number[] = [];
    for (const p of PLANTS) {
      if (!p.recommend || chosen.some((c) => c.plant.id === p.id)) continue;
      const hits = p.bloomMonths.filter((m) => weak.includes(m));
      if (!hits.length) continue;
      let gain = hits.length * (p.pollinatorValue / 3);
      if (p.native) gain += 0.3;
      if (p.water === "low") gain += 0.2;
      if (shady && p.sun === "full") gain -= 0.5;
      gain -= 0.4 * (kinds.get(p.kind) ?? 0); // разнообразие: дерево + клумба + газон лучше, чем 4 клумбы
      if (gain > bestGain) { best = p; bestGain = gain; bestMonths = hits; }
    }
    if (!best) break;

    for (const m of best.bloomMonths) food[m - 1] += best.pollinatorValue * PLANTING_UNITS;
    // месяц «закрыт», только если корма в нём теперь действительно хватает, а не просто что-то зацвело
    bestMonths.forEach((m) => { if (food[m - 1] >= HUNGRY) covered.add(m); });
    kinds.set(best.kind, (kinds.get(best.kind) ?? 0) + 1);
    const extras = [best.native ? "местный вид" : "", best.water === "low" ? "мало полива" : ""].filter(Boolean).join(", ");
    chosen.push({
      plant: best,
      reason: `Цветёт: ${monthsText(bestMonths)} — сейчас здесь в это время почти нечего есть. ${cap(best.note ?? "")}${extras ? ` (${extras})` : ""}`.trim(),
    });
  }

  const newGreen = Math.min(1, s.greenness + 0.03 * chosen.length);
  return {
    zoneId: s.id,
    plants: chosen,
    coveredMonths: [...covered].sort((a, b) => a - b),
    newScore: Math.max(scoreOf(s, month), scoreOf({ food, greenness: newGreen, distanceToGreenM: s.distanceToGreenM }, month)),
  };
}
