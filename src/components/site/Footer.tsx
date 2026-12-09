import Link from "next/link";
import { Mark } from "./Nav";
import { NAV } from "./nav-items";

export function Footer() {
  return (
    <footer className="site-footer no-print mt-24 bg-[#080807] pb-24 lg:pb-12">
      <div className="wrap-page grid gap-10 pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Link href="/" className="flex items-center gap-2.5 text-[1.05rem] font-medium"><Mark />Hungry Bee</Link>
          <p className="mt-4 max-w-[36ch] text-[15px] text-ink/85">Карта корма для пчёл в центре Алматы. Abai Bol Hackathon 2026, кейс Pollinator City.</p>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            {NAV.map((n) => (<li key={n.href}><Link className="text-muted hover:text-ink" href={n.href}>{n.label}</Link></li>))}
          </ul>
        </div>
        <div className="max-w-[70ch] space-y-2 text-sm text-muted">
          <p>Улицы, парки и положения деревьев: © участники OpenStreetMap, лицензия ODbL. Подложка карты: OpenFreeMap.</p>
          <p>Виды деревьев: только подтверждённые наблюдения GBIF.org и фото жителей; дерево без подтверждённого вида в расчёт корма не входит. Откуда каждое число, написано на странице <Link className="underline underline-offset-4 hover:text-ink" href="/how">«Как работает»</Link>.</p>        </div>
      </div>
    </footer>
  );
}
