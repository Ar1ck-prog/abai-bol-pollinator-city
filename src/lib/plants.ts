import raw from "../../data/plants.json";
import type { Plant } from "./types";

export const PLANTS: Plant[] = raw as Plant[];
export const PLANT_BY_ID = new Map(PLANTS.map((p) => [p.id, p]));

export function getPlant(id: string): Plant | undefined {
  return PLANT_BY_ID.get(id);
}

/** Месяцы активного сезона опылителей в Алматы. */
export const SEASON = [3, 4, 5, 6, 7, 8, 9, 10];

export const MONTHS_RU = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
/** «в июле» */
export const MONTHS_IN = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];

/** «март–апрель, июль» */
export function monthsText(ms: number[]): string {
  const s = [...new Set(ms)].sort((a, b) => a - b);
  if (!s.length) return "—";
  const out: string[] = [];
  let a = s[0], b = s[0];
  for (let i = 1; i <= s.length; i++) {
    if (s[i] === b + 1) { b = s[i]; continue; }
    out.push(a === b ? MONTHS_RU[a - 1] : `${MONTHS_RU[a - 1]}–${MONTHS_RU[b - 1]}`);
    a = b = s[i];
  }
  return out.join(", ");
}
