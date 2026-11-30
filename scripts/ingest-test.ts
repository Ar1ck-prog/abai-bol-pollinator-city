/* eslint-disable @typescript-eslint/no-explicit-any -- фейковый клиент Supabase повторяет его нетипизированный цепочечный API */
// Прогон всего пути фото (ingestPhoto) на фейковой базе в памяти, без Supabase и Gemini.
// npm run test:ingest
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";

process.env.VISION_MOCK = "1";
import { ingestPhoto } from "../src/lib/ingest";
import { setAdminForTests } from "../src/lib/supabase";

type Row = Record<string, any>;
const T: Record<string, Row[]> = { photos: [], detections: [], profiles: [], point_events: [] };
const files = new Map<string, Buffer>();

class Q {
  private f: ((r: Row) => boolean)[] = [];
  private op: "select" | "insert" | "update" = "select";
  private payload: any;
  private countHead = false;
  private lim = Infinity;
  constructor(private t: string) {}
  select(_c?: string, o?: { count?: string; head?: boolean }) { if (o?.head) this.countHead = true; return this; }
  insert(rows: Row | Row[]) { this.op = "insert"; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
  update(v: Row) { this.op = "update"; this.payload = v; return this; }
  upsert(v: Row) { if (!T[this.t].some((r) => r.id === v.id)) T[this.t].push({ points: 0, photos_count: 0, ...v }); return this; }
  eq(k: string, v: any) { this.f.push((r) => r[k] === v); return this; }
  gte(k: string, v: any) { this.f.push((r) => r[k] >= v); return this; }
  lte(k: string, v: any) { this.f.push((r) => r[k] <= v); return this; }
  in(k: string, v: any[]) { this.f.push((r) => v.includes(r[k])); return this; }
  order() { return this; }
  limit(n: number) { this.lim = n; return this; }
  private run(): { data: any; error: any; count?: number } {
    const rows = T[this.t];
    if (this.op === "insert") {
      const out: Row[] = [];
      for (const r of this.payload) {
        if (this.t === "photos" && rows.some((x) => x.sha256 === r.sha256)) return { data: null, error: { code: "23505", message: "duplicate" } };
        const row = { id: randomUUID(), created_at: new Date().toISOString(), points: 0, ...r };
        rows.push(row); out.push(row);
      }
      return { data: out, error: null };
    }
    const hit = rows.filter((r) => this.f.every((f) => f(r))).slice(0, this.lim);
    if (this.op === "update") { hit.forEach((r) => Object.assign(r, this.payload)); return { data: hit, error: null }; }
    if (this.countHead) return { data: null, error: null, count: hit.length };
    const withDet = this.t === "photos" ? hit.map((p) => ({ ...p, detections: T.detections.filter((d) => d.photo_id === p.id) })) : hit;
    return { data: withDet, error: null };
  }
  single() { const r = this.run(); return Promise.resolve(r.error ? r : { data: r.data?.[0] ?? null, error: r.data?.[0] ? null : { message: "no rows" } }); }
  maybeSingle() { const r = this.run(); return Promise.resolve(r.error ? r : { data: r.data?.[0] ?? null, error: null }); }
  then(res: (v: any) => any, rej?: (e: any) => any) { return Promise.resolve(this.run()).then(res, rej); }
}

const fake = {
  from: (t: string) => new Q(t),
  rpc: async (_n: string, a: { p_user: string; p_photo: string; p_points: number; p_reason: string }) => {
    const prof = T.profiles.find((p) => p.id === a.p_user)!;
    if (!T.point_events.some((e) => e.photo_id === a.p_photo)) {
      T.point_events.push({ user_id: a.p_user, photo_id: a.p_photo, points: a.p_points });
      prof.points += a.p_points; prof.photos_count += 1;
    }
    return { data: prof.points, error: null };
  },
  storage: { from: () => ({
    upload: async (p: string, b: Buffer) => { if (files.has(p)) return { error: { message: "The resource already exists" } }; files.set(p, b); return { error: null }; },
    getPublicUrl: (p: string) => ({ data: { publicUrl: "https://example.test/" + p } }),
  }) },
};
setAdminForTests(fake);

const img = (name: string, salt = "") => Buffer.concat([fs.readFileSync(`public/plants/${name}.jpg`), Buffer.from(salt)]);
const user = "u1";
T.profiles.push({ id: user, name: "Тест", points: 0, photos_count: 0 });

(async () => {
  // первое фото: баллы + бонус за новую зону
  const a = await ingestPhoto({ bytes: img("lipa"), lat: 43.258, lng: 76.95, source: "citizen", userId: user });
  assert.ok(a.pointsEarned >= 5, "баллы за первое фото");
  assert.equal(a.totalPoints, a.pointsEarned);
  assert.ok(a.photo.detections.length >= 1);
  assert.ok(a.photo.url.startsWith("https://example.test/citizen/"));
  console.log("ok   первое фото:", a.pointsEarned, "баллов,", a.photo.detections.map((d) => d.species).join(", "));

  // тот же файл: без ИИ и без баллов
  const b = await ingestPhoto({ bytes: img("lipa"), lat: 43.258, lng: 76.95, source: "citizen", userId: user });
  assert.equal(b.duplicate, "same_file"); assert.equal(b.pointsEarned, 0); assert.equal(b.photo.id, a.photo.id);
  console.log("ok   тот же файл -> same_file");

  // другое фото того же места: сохраняем, но без баллов
  const c = await ingestPhoto({ bytes: img("lipa", "x"), lat: 43.25801, lng: 76.95001, source: "citizen", userId: user });
  assert.equal(c.duplicate, "same_place"); assert.equal(c.pointsEarned, 0); assert.equal(c.totalPoints, a.totalPoints);
  console.log("ok   то же место -> same_place, фото сохранено:", T.photos.length === 2);

  // другое место в той же ячейке H3: баллы есть, бонуса за новую зону нет
  const d = await ingestPhoto({ bytes: img("akaciya"), lat: 43.2582, lng: 76.9503, source: "citizen", userId: user });
  assert.ok(d.pointsEarned > 0 && !d.duplicate);
  console.log("ok   другое место:", d.pointsEarned, "баллов, всего", d.totalPoints);

  // аноним: фото принимаем, баллов нет
  const e = await ingestPhoto({ bytes: img("topol"), lat: 43.26, lng: 76.94, source: "citizen" });
  assert.equal(e.pointsEarned, 0); assert.equal(e.totalPoints, 0);
  console.log("ok   аноним -> 0 баллов");

  // Mapillary: без баллов
  const f = await ingestPhoto({ bytes: img("klen"), lat: 43.255, lng: 76.945, source: "mapillary", externalId: "123" });
  assert.equal(f.pointsEarned, 0); assert.equal(f.photo.source, "mapillary");
  console.log("ok   mapillary -> 0 баллов");

  // дневной лимит
  for (let i = 0; i < 25; i++) await ingestPhoto({ bytes: img("lipa", "n" + i), lat: 43.25 + i * 0.0008, lng: 76.96, source: "citizen", userId: user });
  const rewarded = T.photos.filter((p) => p.user_id === user && p.points > 0).length;
  assert.equal(rewarded, 20, "не больше 20 фото с баллами в сутки");
  assert.equal(T.profiles[0].points, T.point_events.reduce((s, x) => s + x.points, 0), "баланс = сумма журнала");
  console.log("ok   дневной лимит: фото с баллами", rewarded, "итого баллов", T.profiles[0].points);
  console.log("\nвесь путь фото работает");
})().catch((e) => { console.error(e); process.exit(1); });
