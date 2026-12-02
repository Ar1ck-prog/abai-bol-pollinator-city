import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { getAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

export type LeaderRow = { n: string; p: number; photos: number };
export type Leaderboard = { live: boolean; rows: LeaderRow[] };

/** «Айгерим Калиева» -> «Айгерим К.»: полные фамилии на публичной странице не показываем. */
const short = (name: string) => {
  const [first, last] = name.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : first || "Житель";
};

/** GET /api/leaderboard -> настоящий рейтинг жителей по баллам из базы (топ-10). Без базы: live=false. */
export const GET = handle(async () => {
  const db = getAdmin();
  if (!db) return NextResponse.json({ live: false, rows: [] } satisfies Leaderboard);
  const { data, error } = await db.from("profiles").select("name,points,photos_count")
    .gt("points", 0).order("points", { ascending: false }).limit(10);
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({ n: short(r.name), p: r.points, photos: r.photos_count }));
  return NextResponse.json({ live: true, rows } satisfies Leaderboard, {
    headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
});
