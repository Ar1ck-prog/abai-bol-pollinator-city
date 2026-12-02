import type { Metadata } from "next";
import { Suspense } from "react";
import { preconnect } from "react-dom";
import MapApp from "@/components/map/MapApp";
import { getMapBoot } from "@/lib/data.server";

export const metadata: Metadata = {
  title: "Карта корма для пчёл",
  description: "Центр Алматы по месяцам: где пчёлам нечего есть, какие деревья полезны, где и что посадить. Симулятор посадок и пчелиные коридоры.",
  alternates: { canonical: "/map" },
};

export default function MapPage() {
  // соединение с сервером подложки открываем до того, как MapLibre его попросит
  preconnect("https://tiles.openfreemap.org", { crossOrigin: "anonymous" });
  return (
    <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-sunken text-sm text-muted">Загружаю карту района…</div>}>
      <h1 className="sr-only">Карта корма для пчёл в центре Алматы</h1>
      <MapApp boot={getMapBoot()} />
    </Suspense>
  );
}
