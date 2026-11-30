import { getHeroData } from "@/lib/data.server";

// Данные облёта на главной: статический файл, грузится после первой отрисовки.
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(getHeroData()), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
