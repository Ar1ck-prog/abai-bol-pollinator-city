import { NextResponse } from "next/server";
import { handle, parseMonth } from "@/lib/http";
import { observedPlants } from "@/lib/observations";
import { computeZones } from "@/lib/zones";

export const runtime = "nodejs";

/** GET /api/zones?month=1..12[&problem=1] -> Zone[] (problem=1 — только зоны с оценкой ниже 50) */
export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const month = parseMonth(q.get("month"));
  let zones = computeZones(month, await observedPlants());
  if (q.get("problem") === "1") zones = zones.filter((z) => z.score < 50).sort((a, b) => a.score - b.score);
  return NextResponse.json(zones, { headers: { "cache-control": "public, max-age=60" } });
});
