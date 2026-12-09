// Отчёт для акимата. Цифры и адреса всегда из данных района, ИИ пишет только связный текст.
import type { PlaceType, PlanItem, ScentRoute } from "./plan";
import { MONTH_IN, PLANT_BY_ID, monthsInText, monthsText, type Month } from "./species";

/** Сводный план по району: сколько каждого растения на все выбранные точки. */
export function planTotals(zones: Pick<ReportZone, "index" | "items">[]) {
  const by = new Map<string, { plantId: string; amount: number; unit: PlanItem["unit"]; points: number[] }>();
  for (const z of zones) for (const it of z.items) {
    const row = by.get(it.plantId) ?? { plantId: it.plantId, amount: 0, unit: it.unit, points: [] };
    row.amount += it.amount;
    row.points.push(z.index);
    by.set(it.plantId, row);
  }
  // сначала деревья, потом клумбы и газоны, внутри — по объёму
  return [...by.values()].sort((a, b) => (a.unit === b.unit ? b.amount - a.amount : a.unit === "шт." ? -1 : 1));
}

export interface ReportZone {
  index: number;
  place: string;
  plants: string[];
  gaps: Month[];
  closed: Month[];
  hungry: boolean;
  replace: boolean;
  green: number;
  useful: number;
  /** тип места и объёмы посадки — для сводного плана */
  placeType: PlaceType;
  items: PlanItem[];
}

export interface ReportFacts {
  trees: number;
  usefulShare: number;
  gapMonths: Month[];
  hungryShare: number;
  hungryMonth: Month;
  reachBefore: number;
  reachAfter: number;
  coverage: number;
  coverageAfter: number;
}

export interface ReportDoc {
  mode: "ai" | "template";
  model?: string;
  createdAt: string;
  title: string;
  summary: string;
  facts: { label: string; value: string }[];
  zones: (ReportZone & { why: string })[];
  effect: string;
  steps: string[];
  caveat: string;
  /** ароматный маршрут между выбранными точками */
  route?: Pick<ScentRoute, "order" | "length" | "gaps" | "bridgesNeeded" | "scented" | "months">;
}

export const CAVEAT =
  "Положения деревьев взяты из OpenStreetMap. Вид учтён только там, где он подтверждён наблюдением (GBIF.org) или фото жителя; остальные деревья в расчёт корма не входят, поэтому реальный корм может быть больше. Перед закупкой саженцев точки нужно проверить на месте.";

export function factsList(f: ReportFacts) {
  return [
    { label: "Деревьев в зоне анализа", value: f.trees.toLocaleString("ru-RU") },
    { label: "Полезны для пчёл", value: `${f.usefulShare}%` },
    { label: "Кормовой разрыв", value: monthsText(f.gapMonths) },
    { label: "«Голодные» зелёные зоны", value: `${f.hungryShare}%` },
    { label: `Пчела долетает до корма в ${MONTH_IN[f.hungryMonth]}`, value: `${f.reachBefore}% → ${f.reachAfter}%` },
    { label: "Корм по сезону (ячейки × месяцы)", value: `${f.coverage}% → ${f.coverageAfter}%` },
  ];
}

/** Шаблонный отчёт: работает без ИИ, на тех же данных. */
export function templateReport(f: ReportFacts, zones: ReportZone[], route?: ScentRoute): ReportDoc {
  const names = (z: ReportZone) => z.plants.map((id) => PLANT_BY_ID[id]?.name ?? id);
  return {
    mode: "template",
    createdAt: new Date().toISOString(),
    title: "Посадки для опылителей в центре Алматы",
    summary: `Центр города зелёный, но пчёлам в нём голодно: полезны только ${f.usefulShare}% из ${f.trees.toLocaleString("ru-RU")} деревьев, а ${monthsInText(f.gapMonths)} почти ничего не цветёт. Предлагаем ${zones.length} точек посадки медоносов, которые закрывают конец лета и осень.`,
    facts: factsList(f),
    zones: zones.map((z) => ({
      ...z,
      why: `${z.hungry ? `Зелёная, но голодная зона: ${z.green} растений рядом, полезных ${z.useful}. ` : ""}Сейчас здесь нет корма: ${monthsText(z.gaps)}. ${names(z).join(", ")} закрывают ${monthsText(z.closed)}.${z.replace ? " При плановой замене тополей и карагачей сажать липу или софору." : ""}`,
    })),
    effect: `Если посадить все точки, пчела в ${MONTH_IN[f.hungryMonth]} будет долетать до корма из ${f.reachAfter}% зелёных ячеек района вместо ${f.reachBefore}%. Корм по сезону вырастет с ${f.coverage}% до ${f.coverageAfter}%.`,
    steps: [
      "Весной обследовать точки на месте: свет, полив, подземные сети.",
      "Включить клумбы с иссопом, астрой и шалфеем в весеннюю посадку коммунальных служб района.",
      "При плановой замене аварийных тополей и карагачей сажать липу мелколистную и софору японскую.",
      "Подключить жителей: фото дворов через Hungry Bee уточнят карту видов к осени.",
    ],
    caveat: CAVEAT,
    route: route && { order: route.order, length: route.length, gaps: route.gaps, bridgesNeeded: route.bridgesNeeded, scented: route.scented, months: route.months },
  };
}
