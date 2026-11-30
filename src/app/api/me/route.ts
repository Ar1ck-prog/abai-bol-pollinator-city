import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { requireAdmin } from "@/lib/supabase";
import type { Me } from "@/lib/types";

export const runtime = "nodejs";

/** GET /api/me (Authorization: Bearer <supabase access token>) -> Me */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { data, error } = await requireAdmin().from("profiles").select("id,name,points,photos_count").eq("id", user.id).single();
  if (error) throw error;
  const me: Me = { id: data.id, name: data.name, points: data.points, photosCount: data.photos_count };
  return NextResponse.json(me, { headers: { "cache-control": "no-store" } });
});
