"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "../icons";
import { NAV } from "./Nav";

export function Footer() {
  const path = usePathname();
  if (path.startsWith("/map")) return null;
  return (
    <footer className="no-print mt-24 border-t border-line pb-24 lg:pb-10">
      <div className="wrap-page grid gap-8 pt-10 sm:grid-cols-[1fr_2fr]">
        <div>
          <div className="flex items-center gap-2 font-display font-bold"><Logo size={24} />Pollinator City</div>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">Abai Bol Hackathon 2026 · Кейс 3</p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {NAV.map((n) => (<li key={n.href}><Link className="text-muted hover:text-ink" href={n.href}>{n.label}</Link></li>))}
          </ul>
        </div>
        <div className="max-w-[70ch] space-y-2 text-sm text-muted">
          <p>Улицы, парки и положения деревьев: © участники OpenStreetMap, лицензия ODbL. Подложка карты: OpenFreeMap.</p>
          <p>Виды деревьев, точки съёмки, фото жителей, баллы и рейтинг в прототипе смоделированы. Как именно, написано на странице <Link className="underline underline-offset-4 hover:text-ink" href="/how">«Как работает»</Link>.</p>
          <p>Фото растений: Wikimedia Commons, автор и лицензия подписаны на каждом снимке.</p>
        </div>
      </div>
    </footer>
  );
}
