// Быстрые проверки логики без внешних сервисов: npm test
import assert from "node:assert/strict";
import { cellToLatLng } from "h3-js";
import { almatyMonth, sniffImage } from "../src/lib/ingest";
import { PLANTS, monthsText } from "../src/lib/plants";
import { checkDuplicate, pointsFor, RULES } from "../src/lib/points";
import { dedupe } from "../src/lib/observations";
import { amountText, placeType, planItems, routeGeoJSON, scentRoute } from "../src/lib/plan";
import { recommend } from "../src/lib/recommend";
import { PLANT_BY_ID as SPECIES_PLANT } from "../src/lib/species";
import { normalizeScan } from "../src/lib/scan";
import { clean } from "../src/lib/vision";
import { cellIds, computeZones, statsFor, FULL_FOOD } from "../src/lib/zones";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };

test("база растений корректна", () => {
  const ids = new Set<string>();
  for (const p of PLANTS) {
    assert.ok(!ids.has(p.id), "дубль id " + p.id); ids.add(p.id);
    assert.ok(p.bloomMonths.every((m) => Number.isInteger(m) && m >= 1 && m <= 12), p.id);
    assert.ok([0, 1, 2, 3].includes(p.pollinatorValue), p.id);
    if (p.recommend) assert.ok(p.pollinatorValue >= 1 && p.bloomMonths.length > 0, "рекомендуем бесполезное: " + p.id);
  }
  assert.ok(PLANTS.filter((p) => p.recommend).length >= 10);
});

test("monthsText склеивает диапазоны", () => {
  assert.equal(monthsText([8, 3, 4, 5, 10]), "март–май, август, октябрь");
  assert.equal(monthsText([]), "—");
});

test("зоны: все ячейки, оценки 0..100, 12 месяцев", () => {
  for (const m of [1, 4, 7, 10]) {
    const z = computeZones(m);
    assert.equal(z.length, cellIds().length);
    for (const x of z) {
      assert.ok(x.score >= 0 && x.score <= 100);
      assert.equal(x.bloomByMonth.length, 12);
      assert.ok(x.polygon.length >= 6);
      assert.ok(x.problem.length > 5);
    }
  }
});

test("новые цветущие растения повышают оценку", () => {
  const id = computeZones(7).sort((a, b) => a.score - b.score)[0].id;
  const before = computeZones(7).find((z) => z.id === id)!.score;
  const s = statsFor(id)!;
  const [lat, lng] = cellToLatLng(id);
  const extra = Array.from({ length: 6 }, () => ({ lat, lng, plantId: "lipa", source: "photo" as const }));
  const after = computeZones(7, extra).find((z) => z.id === id)!;
  assert.equal(after.plantsCount, s.plantsCount + 6);
  assert.ok(after.score > before, `${before} -> ${after.score}`);
});

test("рекомендации закрывают голодные месяцы и не хуже исходной оценки", () => {
  for (const id of cellIds().slice(0, 60)) {
    const s = statsFor(id)!;
    const r = recommend(s, 7);
    assert.equal(r.zoneId, id);
    assert.ok(r.plants.length <= 4);
    assert.ok(r.plants.every((p) => p.plant.recommend));
    assert.ok(r.coveredMonths.every((m) => r.plants.some((p) => p.plant.bloomMonths.includes(m))));
    assert.ok(new Set(r.plants.map((p) => p.plant.id)).size === r.plants.length);
  }
  const sated = { id: cellIds()[0], greenness: 1, ndvi: 0.8, plantsCount: 50, food: new Array(12).fill(FULL_FOOD * 2), bloomByMonth: new Array(12).fill(10), distanceToGreenM: 0, plantIds: new Map() };
  assert.equal(recommend(sated).plants.length, 0, "сытой зоне ничего не нужно");
});

test("баллы: база, бонусы, потолок", () => {
  assert.equal(pointsFor([], false).points, RULES.emptyPhoto);
  assert.equal(pointsFor([{ plantId: "karagach", kind: "tree", blooming: false, confidence: 0.9 }], false).points, RULES.base);
  const many = Array.from({ length: 10 }, () => ({ plantId: "lipa", kind: "tree" as const, blooming: true, confidence: 0.9 }));
  assert.equal(pointsFor(many, true).points, Math.min(RULES.cap, RULES.base + RULES.maxBloomingBonus * RULES.perBloomingMelliferous + RULES.newCellBonus));
  // цветущий карагач — не медонос, бонуса нет
  assert.equal(pointsFor([{ plantId: "karagach", kind: "tree", blooming: true, confidence: 0.9 }], false).points, RULES.base);
});

test("антинакрутка: то же место и дневной лимит", () => {
  const now = new Date("2026-07-10T12:00:00Z");
  const h = (hours: number) => new Date(now.getTime() - hours * 3600e3);
  assert.equal(checkDuplicate(43.26, 76.95, [], now), null);
  assert.equal(checkDuplicate(43.26, 76.95, [{ lat: 43.26005, lng: 76.95, createdAt: h(2), points: 5 }], now), "same_place");
  assert.equal(checkDuplicate(43.26, 76.95, [{ lat: 43.261, lng: 76.95, createdAt: h(2), points: 5 }], now), null, "110 м — другое место");
  assert.equal(checkDuplicate(43.26, 76.95, [{ lat: 43.26, lng: 76.95, createdAt: h(30), points: 5 }], now), null, "вчерашнее не считается");
  assert.equal(checkDuplicate(43.26, 76.95, [{ lat: 43.26, lng: 76.95, createdAt: h(1), points: 0 }], now), null, "фото без баллов не блокирует");
  const lots = Array.from({ length: RULES.dailyLimit }, (_, i) => ({ lat: 43.25 + i * 0.001, lng: 76.94, createdAt: h(1), points: 5 }));
  assert.equal(checkDuplicate(43.3, 76.9, lots, now), "daily_limit");
});

test("тип файла по сигнатуре", () => {
  assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.mime, "image/jpeg");
  assert.equal(sniffImage(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))?.mime, "image/webp");
  assert.equal(sniffImage(Buffer.from("\0\0\0\x18ftypheic\0\0"))?.mime, "image/heic");
  assert.equal(sniffImage(Buffer.from("<html><script>alert(1)")), null);
});

test("месяц по времени Алматы", () => {
  assert.equal(almatyMonth(new Date("2026-06-30T20:00:00Z")), 7); // 01:00 1 июля в Алматы
  assert.equal(almatyMonth(new Date("2026-06-30T10:00:00Z")), 6);
});

test("ответ ИИ: чистка неизвестных и неуверенных", () => {
  const r = clean({ isPlantPhoto: true, plants: [
    { plantId: "lipa", kind: "flowers", blooming: true, confidence: 0.9 },
    { plantId: "unknown", kind: "tree", blooming: false, confidence: 0.9 },
    { plantId: "palma", kind: "tree", blooming: false, confidence: 0.9 },
    { plantId: "topol", kind: "tree", blooming: false, confidence: 0.3 },
  ] });
  assert.deepEqual(r.plants.map((p) => p.plantId), ["lipa"]);
  assert.equal(r.plants[0].kind, "tree", "тип берётся из базы");
  assert.deepEqual(clean({ isPlantPhoto: false, plants: [{ plantId: "lipa", kind: "tree", blooming: true, confidence: 1 }] }).plants, []);
});

test("скан: ответ модели приводится к честным значениям", () => {
  const r = normalizeScan({
    objects: [
      { label: "куст", species: "other", kind: "shrub", state: "ok", blooming: "false", pollinator_value: 2.5, bloom_months: [4.5, 7, 7.2], box: [0, 0, 10, 10] },
      { label: "что-то", species: "other", kind: "rock", state: "", blooming: true, pollinator_value: 3, box: [0, 0, 5, 5] },
    ],
    empty_months: [9, 9, 3.5, 11, 5],
  });
  assert.equal(r.objects.length, 1, "неизвестный тип отброшен, а не стал деревом");
  assert.equal(r.objects[0].blooming, false, "строка false — не true");
  assert.ok(Number.isInteger(r.objects[0].value) && r.objects[0].value <= 1, "ценность незнакомого вида целая и осторожная");
  assert.deepEqual(r.objects[0].bloom, [7]);
  assert.deepEqual(r.emptyMonths, [5, 9]);
});

test("наблюдения: одно дерево с десяти фото — одно дерево", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ photo_id: "p" + i, plant_id: "lipa", lat: 43.258, lng: 76.95 }));
  assert.equal(dedupe(rows).length, 1);
  const two = [{ photo_id: "a", plant_id: "lipa", lat: 43.258, lng: 76.95 }, { photo_id: "a", plant_id: "lipa", lat: 43.258, lng: 76.95 }];
  assert.equal(dedupe([...two, ...rows]).length, 2, "две липы на одном фото остаются двумя");
});

test("ароматный маршрут: порядок, разрывы и маячки-мостики", () => {
  const P = (id: string) => SPECIES_PLANT[id];
  const recs = [
    { index: 1, x: 0, y: 0, plants: [P("shalfey")] },
    { index: 2, x: 1000, y: 0, plants: [P("astra")] },
    { index: 3, x: 250, y: 0, plants: [P("lipa")] },
  ];
  const r = scentRoute(recs);
  assert.deepEqual(r.order, [1, 3, 2], "от №1 к ближайшей");
  assert.equal(r.length, 1000);
  assert.equal(r.gaps, 1, "750 м пчела не перелетит, 250 м — да");
  assert.equal(r.bridgesNeeded, 2, "750 м → два маячка, шаг 250 м");
  assert.ok(r.legs[1].bridges.every(([x]) => x > 250 && x < 1000));
  assert.equal(r.scented, 2, "шалфей и липа пахнут, астра нет");
  assert.deepEqual(r.emptyMonths, [3, 4, 5], "весной на маршруте ничего не цветёт");
  const gj = routeGeoJSON({ origin: [76.9, 43.26], mPerDeg: [81000, 111000] } as never, recs, r);
  assert.equal(gj.features.filter((f) => f.properties.kind === "leg").length, 2);
  assert.equal(gj.features.filter((f) => f.properties.kind === "bridge").length, 2);
  assert.equal(scentRoute([]).order.length, 0);
});

test("план точки: объёмы по типу места, закрываемые месяцы", () => {
  assert.equal(placeType({ road: 55, park: 3 }), "road", "дорога важнее парка");
  assert.equal(placeType({ road: 10, park: 3 }), "park");
  assert.equal(placeType({ road: 10, park: -1 }), "yard");
  const it = planItems([SPECIES_PLANT["lipa"], SPECIES_PLANT["issop"]], [8, 9, 10], "yard");
  assert.deepEqual(it.map((i) => [i.amount, i.unit]), [[2, "шт."], [15, "м²"]]);
  assert.deepEqual(it[0].closes, [], "липа цветёт в июне–июле, пустые месяцы не закрывает");
  assert.deepEqual(it[1].closes, [8, 9]);
  assert.equal(amountText(it), "2 дер. и 15 м²");
});

console.log(`\n${n} проверок пройдено`);
