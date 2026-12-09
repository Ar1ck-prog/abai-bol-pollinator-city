"use client";

import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconCheck, IconCoin, IconScan } from "../icons";
import { btn } from "../ui";
import type { Leaderboard } from "@/app/api/leaderboard/route";
import { RULES_TEXT } from "@/lib/points";
import { SHOP } from "@/lib/shop";
import { confetti, resetWallet, spend, useWallet } from "@/lib/wallet";

export function Cabinet() {
  const w = useWallet();
  const reduce = useReducedMotion();
  const [pending, setPending] = useState<string | null>(null);
  const [last, setLast] = useState<{ item: string; code: string } | null>(null);
  // рейтинг — настоящие жители из базы; выдуманных соседей нет
  const [lb, setLb] = useState<Leaderboard | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/leaderboard", { signal: ac.signal }).then((r) => r.json()).then(setLb).catch(() => {});
    return () => ac.abort();
  }, []);

  const board = useMemo(() => {
    const rows = [...(lb?.rows ?? []).map((r) => ({ n: r.n, p: r.p, me: false })), { n: "Вы", p: w.points, me: true }];
    return rows.sort((a, b) => b.p - a.p);
  }, [lb, w.points]);
  const place = board.findIndex((r) => r.me) + 1;
  const nextUp = place > 1 ? board[place - 2] : null;
  const goal = [...SHOP].sort((a, b) => a.c - b.c).find((s) => s.c > w.points) ?? null;
  const earned = w.history.filter((h) => h.v > 0);

  const buy = (s: (typeof SHOP)[number], el: HTMLElement) => {
    if (pending !== s.id) { setPending(s.id); return; }
    setPending(null);
    const code = spend(s.n, s.c);
    if (code) { setLast({ item: s.n, code }); confetti(el); }
  };

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="bal-h" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="bal-h" className="font-sans text-base font-bold">Баланс</h2>
          <p className="mt-2 flex items-baseline gap-2">
            <b className="font-display text-6xl font-medium tabular text-pollen">{w.points}</b>
            <span className="text-muted">баллов · демо-счёт</span>
          </p>
          {goal && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted"><span>До бонуса «{goal.n}»</span><span className="font-mono">{w.points} / {goal.c}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sunken">
                <span className="block h-full rounded-full bg-gradient-to-r from-[#e2a91b] to-[#f7c75a] transition-[width] duration-700" style={{ width: `${Math.max(3, (w.points / goal.c) * 100)}%` }} />
              </div>
            </div>
          )}
          <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
            {[["Фото отправлено", w.photos], ["Место в районе", `${place} из ${board.length}`], ["Бонусов получено", w.codes.length]].map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse justify-end bg-surface px-3 py-2.5"><dt className="text-xs text-muted">{k}</dt><dd className="m-0 font-display text-lg font-medium">{v}</dd></div>
            ))}
          </dl>
          {nextUp && <p className="mt-3 text-sm text-muted">До {place - 1}-го места: {nextUp.p - w.points + 1} баллов. Это примерно {Math.ceil((nextUp.p - w.points + 1) / 25)} фото улиц с деревьями.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/scan" className={btn("violet", "md")}><IconScan size={18} />Сфотографировать улицу</Link>
          </div>

          <h2 className="mt-8 font-sans text-base font-bold">История</h2>
          {!earned.length && (
            <div className="mt-3 rounded-lg border border-dashed border-pollen/40 p-4 text-sm">
              <p className="font-semibold">Пока ни одного фото</p>
              <p className="mt-1 text-muted">Снимите двор или улицу с деревьями: {RULES_TEXT.slice(0, 3).map(([v, t]) => `${v} ${t}`).join("; ")}.</p>
            </div>
          )}
          <ul className="mt-2 divide-y divide-line text-sm">
            {w.history.slice().reverse().slice(0, 8).map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{h.t}</span><span className={`font-mono ${h.v > 0 ? "text-fed-ink" : "text-hungry-ink"}`}>{h.v > 0 ? "+" : ""}{h.v}</span></li>
            ))}
          </ul>
          <button type="button" onClick={resetWallet} className="mt-3 text-xs text-muted underline underline-offset-4 hover:text-ink">Сбросить демо-счёт</button>
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="shop-h" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 id="shop-h" className="font-sans text-base font-bold">Обменять баллы</h2>
            <ul className="mt-3 space-y-2">
              {SHOP.map((s) => {
                const can = w.points >= s.c, conf = pending === s.id;
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                    <div className="min-w-0"><p className="font-semibold">{s.n}</p><p className="text-xs text-muted">{s.d}</p></div>
                    <button type="button" disabled={!can} onClick={(e) => buy(s, e.currentTarget)} aria-live="polite"
                      className={btn(conf ? "violet" : "secondary", "sm", "shrink-0")}>
                      {conf ? `Подтвердить −${s.c}` : <><IconCoin size={16} />{s.c}</>}
                    </button>
                  </li>
                );
              })}
            </ul>
            {last && (
              <p role="status" className="mt-3 flex items-center gap-2 rounded-md bg-fed-ink/10 p-3 text-sm">
                <IconCheck size={18} className="shrink-0 text-fed-ink" />{last.item}: код <b className="font-mono">{last.code}</b>. Покажите его партнёру.
              </p>
            )}
            <p className="mt-3 text-xs text-muted">Планируем: партнёров пока нет, коды в демо условные. Договоримся с партнёрами после пилота с акиматом.</p>
          </section>

          <section aria-labelledby="board-h" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 id="board-h" className="font-sans text-base font-bold">Рейтинг жителей района</h2>
            <ol className="mt-3 space-y-1">
              {board.map((r, i) => (
                <m.li key={r.n} layout={!reduce} transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className={`flex items-center gap-3 rounded-md px-2 py-1.5 text-sm ${r.me ? "bg-pollen-soft font-semibold" : ""}`}>
                  <span className="w-6 text-right font-mono text-xs text-muted">{i + 1}</span>
                  <span className="flex-1">{r.n}</span>
                  <span className="font-mono">{r.p}</span>
                </m.li>
              ))}
            </ol>
            <p className="mt-3 flex items-baseline gap-2 text-xs text-muted"><span className="inline-block size-2 shrink-0 rounded-full bg-pollen" aria-hidden />
              {lb === null ? "Загружаю рейтинг…"
                : !lb.live ? "База жителей не подключена: в рейтинге пока только вы."
                : lb.rows.length ? "Настоящие жители, вошедшие в аккаунт. Без входа ваш счёт хранится только в этом браузере."
                : "Пока никто не прислал фото — станьте первым. Без входа ваш счёт хранится только в этом браузере."}
            </p>
          </section>
        </div>
      </div>
    </LazyMotion>
  );
}
