import { getHeatGeoJSON } from "@/lib/data.server";

// Статический файл, собирается при сборке из той же модели, что и страницы.
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(getHeatGeoJSON()), {
    headers: { "Content-Type": "application/geo+json; charset=utf-8", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
