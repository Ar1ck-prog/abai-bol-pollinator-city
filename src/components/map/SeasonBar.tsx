"use client";

import { useRef, useState } from "react";
import { IconPause, IconPlay } from "../icons";
import { ALL_MONTHS, MONTH_FULL, MONTH_SHORT, SEASON, SEASON_RU, seasonOf } from "@/lib/species";

/**
 * Шкала сезона: график цветения и переключатель месяца в одном контроле.
 * Жёлтое: цветут полезные деревья района. Фиолетовое: что добавили посадки.
 * Пустые месяцы заштрихованы (второй признак кроме цвета).
 */
export function SeasonBar({ month, onMonth, bloom, added, gaps, playing, onPlay, compact = false }: {
  month: number;
  onMonth: (m: number) => void;
  bloom: number[];
  added: number[];
  gaps: number[];
  playing: boolean;
  onPlay: () => void;
  compact?: boolean;
}) {
  const max = Math.max(1, ...SEASON.map((m) => bloom[m] + added[m]));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // направление листания: вперёд — название въезжает справа, назад — слева (декабрь → январь считаем вперёд)
  const [last, setLast] = useState(month);
  const [dir, setDir] = useState(0);
  if (last !== month) {
    const d = month - last;
    setDir(Math.abs(d) > 6 ? -Math.sign(d) : Math.sign(d));
    setLast(month);
  }
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const m = e.key === "Home" ? 1 : 12;
      onMonth(m); refs.current[m - 1]?.focus();
      return;
    }
    if (!d) return;
    e.preventDefault();
    const m = ((month - 1 + d + 12) % 12) + 1;
    onMonth(m);
    refs.current[m - 1]?.focus();
  };
  const h = compact ? 40 : 56;
  const active = SEASON.includes(month as never);
  const now = bloom[month] + added[month];
  return (
    <div className="flex items-end gap-3">
      <button type="button" onClick={onPlay} aria-pressed={playing}
        aria-label={playing ? "Остановить прокрутку года" : "Прокрутить год по месяцам"}
        className="press grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bg hover:opacity-90">
        <span className="morph" aria-hidden>
          <span className={playing ? "off" : ""}><IconPlay size={18} /></span>
          <span className={playing ? "" : "off"}><IconPause size={18} /></span>
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <p className="font-display text-base font-medium leading-none" aria-live="polite">
            <span key={month} className={dir > 0 ? "month-r" : dir < 0 ? "month-l" : ""}>{MONTH_FULL[month][0].toUpperCase() + MONTH_FULL[month].slice(1)}</span>
            <span className="ml-2 font-sans text-sm font-normal text-muted">
              {active ? `цветут ${now} полезных` : `${SEASON_RU[seasonOf(month)]}, пчёлы зимуют`}
            </span>
          </p>
          {!compact && <p className="hidden text-xs text-muted sm:block">← → переключают месяц</p>}
        </div>
        <div role="radiogroup" aria-label="Месяц" onKeyDown={onKey} className="grid grid-cols-12 gap-0.5 sm:gap-1">
          {ALL_MONTHS.map((m, i) => {
            const winter = !SEASON.includes(m);
            const gap = gaps.includes(m);
            const b = bloom[m], a = added[m];
            const sel = m === month;
            return (
              <button key={m} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={sel} tabIndex={sel ? 0 : -1}
                aria-label={`${MONTH_FULL[m]}: ${winter ? "пчёлы зимуют" : gap && !a ? "кормовой разрыв" : `цветут ${b + a}`}`}
                onClick={() => onMonth(m)}
                className={`group relative flex flex-col items-stretch justify-end rounded-sm pt-1 ${sel ? "bg-sunken outline-2 outline-ink" : "hover:bg-sunken"}`}>
                <span className="relative mx-auto flex w-[70%] flex-col justify-end" style={{ height: h }} aria-hidden>
                  {winter ? (
                    <span className="block h-1 rounded-full bg-line" />
                  ) : (
                    <>
                      {a > 0 && <span className="block rounded-t-[3px] bg-violet transition-[height] duration-500" style={{ height: `${Math.max(5, (a / max) * h)}px` }} />}
                      {b > 0 ? (
                        <span className={`block bg-pollen ${a > 0 ? "" : "rounded-t-[3px]"}`} style={{ height: `${Math.max(2, (b / max) * h)}px` }} />
                      ) : (
                        !a && <span className="block h-3 rounded-t-[3px] border border-hungry bg-[repeating-linear-gradient(135deg,var(--hungry)_0_2px,transparent_2px_5px)]" />
                      )}
                    </>
                  )}
                </span>
                <span className={`mt-1 text-center font-mono text-[0.625rem] leading-none ${gap && !a ? "font-semibold text-hungry-ink" : sel ? "font-semibold text-ink" : "text-muted"}`}>
                  {MONTH_SHORT[m]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
