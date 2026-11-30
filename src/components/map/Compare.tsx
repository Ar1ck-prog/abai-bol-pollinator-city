"use client";

// Сравнение двух месяцев шторкой: справа от границы вторая карта с другим месяцем.
// Вторая карта «пассивная»: без ввода и маркеров, камера повторяет основную.
// Создаётся только в режиме сравнения и уничтожается при выходе (второй WebGL-контекст не висит).
import { useEffect, useRef, useState } from "react";
import { IconClose } from "../icons";
import type { MapBoot } from "@/lib/boot";
import type { CellStats } from "@/lib/model";
import { ALL_MONTHS, MONTH_FULL } from "@/lib/species";
import type { MapController } from "./controller";

export function Compare({ main, boot, monthA, monthB, setMonthB, stats, onClose }: {
  main: MapController; boot: MapBoot; monthA: number; monthB: number; setMonthB: (m: number) => void; stats: CellStats[] | null; onClose: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const ctrl = useRef<MapController | null>(null);
  const [split, setSplit] = useState(50);
  const initB = useRef(monthB);

  useEffect(() => {
    let dead = false, other: MapController | null = null;
    const sync = () => {
      const m = main.map;
      other?.map.jumpTo({ center: m.getCenter(), zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() });
    };
    import("./controller").then(({ MapController }) => {
      if (dead || !boxRef.current) return;
      other = new MapController(boxRef.current, boot, {
        month: initB.current, passive: true,
        onSelect: () => {}, onMapClick: () => {}, onWheelHint: () => {}, onError: () => {}, onReady: () => {},
      });
      ctrl.current = other;
      sync();
      main.map.on("move", sync);
    });
    return () => { dead = true; main.map.off("move", sync); other?.destroy(); ctrl.current = null; };
  }, [main, boot]);

  useEffect(() => { ctrl.current?.setMonth(monthB); }, [monthB]);
  useEffect(() => { ctrl.current?.setStats(stats); }, [stats]);

  // перетаскивание границы
  const drag = useRef(false);
  const move = (x: number) => {
    const r = boxRef.current?.parentElement?.getBoundingClientRect();
    if (r) setSplit(Math.min(95, Math.max(5, ((x - r.left) / r.width) * 100)));
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }} aria-hidden>
        <div ref={boxRef} className="h-full w-full" />
      </div>
      <div className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-surface shadow-[0_0_0_1px_var(--line)]" style={{ left: `${split}%` }}>
        <div role="slider" tabIndex={0} aria-label={`Граница сравнения: слева ${MONTH_FULL[monthA]}, справа ${MONTH_FULL[monthB]}`}
          aria-valuemin={5} aria-valuemax={95} aria-valuenow={Math.round(split)}
          onKeyDown={(e) => { if (e.key === "ArrowLeft") setSplit((s) => Math.max(5, s - 5)); if (e.key === "ArrowRight") setSplit((s) => Math.min(95, s + 5)); if (e.key === "Escape") onClose(); }}
          onPointerDown={(e) => { drag.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => drag.current && move(e.clientX)}
          onPointerUp={() => { drag.current = false; }}
          className="pointer-events-auto absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full border border-line bg-surface font-bold shadow-float">
          ⟷
        </div>
      </div>
      <div className="pointer-events-auto absolute top-[72px] flex items-center gap-2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-bg shadow-float" style={{ right: `calc(${100 - split}% + 12px)` }}>
        {MONTH_FULL[monthA][0].toUpperCase() + MONTH_FULL[monthA].slice(1)}
      </div>
      <div className="pointer-events-auto absolute top-[72px] flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm font-semibold shadow-float" style={{ left: `calc(${split}% + 12px)` }}>
        <label htmlFor="cmp-month" className="sr-only">Месяц справа</label>
        <select id="cmp-month" value={monthB} onChange={(e) => setMonthB(Number(e.target.value))} className="bg-transparent py-1 font-semibold focus:outline-none">
          {ALL_MONTHS.map((m) => <option key={m} value={m}>{MONTH_FULL[m][0].toUpperCase() + MONTH_FULL[m].slice(1)}</option>)}
        </select>
        <button type="button" onClick={onClose} aria-label="Закончить сравнение" className="grid size-8 place-items-center rounded-full hover:bg-sunken"><IconClose size={16} /></button>
      </div>
    </div>
  );
}
