import { MONTH_FULL, MONTH_SHORT, SEASON } from "@/lib/species";

/**
 * Плашка месяцев. Цветёт: пыльца. Пустой месяц: подложка «голода» и точка-маркер,
 * чтобы разница читалась не только цветом.
 */
export function MonthStrip({ on, gaps = [], months = SEASON, current, label }: {
  on: readonly number[]; gaps?: readonly number[]; months?: readonly number[]; current?: number; label?: string;
}) {
  const desc = months.map((m) => `${MONTH_FULL[m]}: ${on.includes(m) ? "цветёт" : gaps.includes(m) ? "нет корма" : "—"}`).join(", ");
  return (
    <div role="img" aria-label={label ? `${label}. ${desc}` : desc} className="flex gap-0.5">
      {months.map((m) => {
        const y = on.includes(m), g = !y && gaps.includes(m);
        return (
          <span key={m}
            className={`relative flex-1 rounded-sm py-1 text-center font-mono text-[0.625rem] leading-none ${y ? "bg-pollen font-semibold text-on-pollen" : g ? "bg-hungry-soft text-hungry-ink" : "bg-sunken text-muted"} ${current === m ? "outline-2 outline-offset-1 outline-ink" : ""}`}>
            {MONTH_SHORT[m]}
            {g && <i className="absolute right-0.5 top-0.5 size-1 rounded-full bg-hungry-ink" aria-hidden />}
          </span>
        );
      })}
    </div>
  );
}
