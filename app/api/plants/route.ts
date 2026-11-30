import { NextResponse } from "next/server";
import { PLANTS } from "@/lib/plants";

/** GET /api/plants[?recommend=1] -> Plant[] */
export function GET(req: Request) {
  const onlyRec = new URL(req.url).searchParams.get("recommend") === "1";
  return NextResponse.json(onlyRec ? PLANTS.filter((p) => p.recommend) : PLANTS, { headers: { "cache-control": "public, max-age=3600" } });
}
