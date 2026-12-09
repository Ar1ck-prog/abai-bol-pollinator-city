"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconClose, IconHome, IconLeaf, IconMap, IconMenu, IconScan, IconUser } from "../icons";

import { HEADER_NAV, NAV } from "./nav-items";

const TABS = [
  { href: "/", label: "Главная", Icon: IconHome },
  { href: "/map", label: "Карта", Icon: IconMap },
  { href: "/scan", label: "Скан", Icon: IconScan },
  { href: "/plants", label: "Растения", Icon: IconLeaf },
  { href: "/me", label: "Кабинет", Icon: IconUser },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Знак: медовая плитка с буквой H. */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-[6px] bg-pollen font-semibold text-on-pollen"
      style={{ width: size, height: size, fontSize: size * 0.54 }}>H</span>
  );
}

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- закрываем меню при переходе
  useEffect(() => setOpen(false), [path]);
  if (path.startsWith("/map")) return null; // у карты своя панель
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="wrap-page flex h-16 items-center justify-between gap-4 lg:grid lg:h-[72px] lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex items-center gap-2.5 justify-self-start text-[1.05rem] font-medium tracking-[-0.01em]" aria-label="Hungry Bee, на главную">
          <Mark /> Hungry Bee
        </Link>
        <nav aria-label="Разделы" className="hidden items-center gap-1 lg:flex">
          {HEADER_NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}
              className="rounded-md px-3 py-2 text-[15px] font-medium text-ink/85 hover:text-ink aria-[current=page]:text-pollen">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 justify-self-end">
          <Link href="/me" aria-current={isActive(path, "/me") ? "page" : undefined}
            className="hidden min-h-11 items-center px-3 text-[15px] font-medium text-ink/85 hover:text-ink aria-[current=page]:text-pollen lg:inline-flex">
            Кабинет
          </Link>
          <Link href="/map" className="hidden min-h-11 items-center gap-2 rounded-[10px] bg-pollen px-4 text-[15px] font-medium text-on-pollen transition-transform hover:-translate-y-px hover:bg-[#ffc94d] active:translate-y-px lg:inline-flex">
            Открыть карту <span aria-hidden>→</span>
          </Link>
          <button type="button" className="grid size-11 place-items-center rounded-md border border-line bg-surface lg:hidden"
            aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Закрыть меню" : "Открыть меню"} onClick={() => setOpen((o) => !o)}>
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Все разделы" className="border-t border-line bg-bg lg:hidden">
          <ul className="wrap-page grid grid-cols-2 gap-1 py-3">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-md px-3 font-medium aria-[current=page]:bg-surface aria-[current=page]:text-pollen">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  if (path.startsWith("/map")) return null;
  return (
    <nav aria-label="Быстрые разделы" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const on = isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium ${on ? "text-pollen" : "text-muted"}`}>
                <Icon size={20} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
