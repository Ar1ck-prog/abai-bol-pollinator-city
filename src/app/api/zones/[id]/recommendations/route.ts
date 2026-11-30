import { NextResponse } from "next/server";
import { handle, parseMonth } from "@/lib/http";
import { observedPlants } from "@/lib/observations";
import { recommend } from "@/lib/recommend";
import { HttpError } from "@/lib/supabase";
import { statsFor } from "@/lib/zones";

export const runtime = "nodejs";

/** GET /api/zones/:id/recommendations[?month=1..12] -> Recommendation */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const month = parseMonth(new URL(req.url).searchParams.get("month"));
  const stats = statsFor(id, await observedPlants());
  if (!stats) throw new HttpError(404, "Нет такой зоны");
  return NextResponse.json(recommend(stats, month), { headers: { "cache-control": "public, max-age=60" } });
});
