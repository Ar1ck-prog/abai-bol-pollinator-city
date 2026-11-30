"use client";

import dynamic from "next/dynamic";

// Облёт грузится отдельным чанком после гидратации: стартовый JS главной меньше,
// а заглушка того же размера не даёт сдвига вёрстки.
const Flyover = dynamic(() => import("./Flyover").then((m) => m.Flyover), {
  ssr: false,
  loading: () => (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-float">
      <div className="aspect-[7/5] w-full bg-sunken" />
      <div className="h-[41px] border-t border-line" />
    </div>
  ),
});

export function FlyoverLazy({ park }: { park: string }) {
  return <Flyover park={park} />;
}
