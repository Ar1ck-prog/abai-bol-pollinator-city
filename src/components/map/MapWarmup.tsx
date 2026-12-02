"use client";

// Прогрев карты со страниц, откуда на неё переходят (главная): когда браузер свободен,
// заранее качаем код MapLibre, стиль подложки и слои района. Переход на /map тогда почти мгновенный.
import { useEffect } from "react";

const STYLE = { light: "https://tiles.openfreemap.org/styles/liberty", dark: "https://tiles.openfreemap.org/styles/dark" };

export function MapWarmup() {
  useEffect(() => {
    // экономия трафика — ничего лишнего не качаем
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2500));
    const id = ric(() => {
      void import("./controller").catch(() => {});
      const t = document.documentElement.dataset.theme;
      const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      for (const u of [dark ? STYLE.dark : STYLE.light, "/data/trees.geojson", "/data/cells.geojson", "/data/meta.json"]) {
        void fetch(u, { mode: u.startsWith("http") ? "cors" : "same-origin" }).catch(() => {});
      }
    }, { timeout: 5000 });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id as number);
  }, []);
  return null;
}
