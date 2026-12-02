// Правила начисления баллов и защита от накруток. Чистые функции — легко тестировать.
import { distM } from "./area";
import type { RawDetection } from "./vision";
import { getPlant } from "./plants";

export const RULES = {
  /** Повтор: то же место (метры) за это время (часы) — без баллов. */
  samePlaceM: 15,
  samePlaceHours: 24,
  /** Не больше стольких фото с баллами за сутки. */
  dailyLimit: 20,
  base: 5,
  emptyPhoto: 1,
  perBloomingMelliferous: 3,
  maxBloomingBonus: 3,
  newCellBonus: 5,
  cap: 25,
};

export interface RecentPhoto { lat: number; lng: number; createdAt: Date; points: number }

export type Duplicate = "same_place" | "daily_limit";

/** Можно ли вообще начислять баллы за это фото (до вызова ИИ). Совпадение файла проверяется отдельно по sha256. */
export function checkDuplicate(lat: number, lng: number, recent: RecentPhoto[], now = new Date()): Duplicate | null {
  const day = now.getTime() - 24 * 3600e3;
  const rewarded = recent.filter((r) => r.points > 0 && r.createdAt.getTime() >= day);
  if (rewarded.length >= RULES.dailyLimit) return "daily_limit";
  const placeSince = now.getTime() - RULES.samePlaceHours * 3600e3;
  if (rewarded.some((r) => r.createdAt.getTime() >= placeSince && distM(lat, lng, r.lat, r.lng) < RULES.samePlaceM)) return "same_place";
  return null;
}

/** Правила словами — один текст для сайта и для сервера. */
export const RULES_TEXT: [string, string][] = [
  [`+${RULES.base}`, "фото улицы или двора"],
  [`+${RULES.perBloomingMelliferous}`, `за каждый цветущий медонос на фото (до ${RULES.maxBloomingBonus})`],
  [`+${RULES.newCellBonus}`, "первое фото в этой зоне карты"],
  [`до ${RULES.cap}`, `за одно фото, не больше ${RULES.dailyLimit} фото с баллами в сутки`],
];

/** Сколько баллов дать за фото с такими распознаваниями. */
export function pointsFor(plants: RawDetection[], isNewCell: boolean): { points: number; reason: string } {
  if (!plants.length) return { points: RULES.emptyPhoto, reason: "растений не найдено" };
  const blooming = plants.filter((p) => p.blooming && (getPlant(p.plantId)?.pollinatorValue ?? 0) >= 2).length;
  const bonus = Math.min(blooming, RULES.maxBloomingBonus) * RULES.perBloomingMelliferous;
  const cell = isNewCell ? RULES.newCellBonus : 0;
  const points = Math.min(RULES.cap, RULES.base + bonus + cell);
  const parts = [`${plants.length} раст.`, blooming ? `${blooming} цветущих медоносов` : "", isNewCell ? "первое фото в этой зоне" : ""].filter(Boolean);
  return { points, reason: parts.join(", ") };
}
