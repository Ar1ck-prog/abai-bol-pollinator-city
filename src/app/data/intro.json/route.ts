import { getIntroData } from "@/lib/intro.server";

// Данные сцены на главной: статический файл, грузится после первой отрисовки.
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(getIntroData()), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
