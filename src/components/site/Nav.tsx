"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconClose, IconHome, IconLeaf, IconMap, IconMenu, IconMoon, IconScan, IconSun, IconUser, Logo } from "../icons";

import { HEADER_NAV, NAV } from "./nav-items";

const TABS = [
  { href: "/", label: "Главная", Icon: IconHome },
  { href: "/map", label: "Карта", Icon: IconMap },
  { href: "/scan", label: "Скан", Icon: IconScan },
  { href: "/plants", label: "Растения", Icon: IconLeaf },
  { href: "/me", label: "Кабинет", Icon: IconUser },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- читаем тему, выставленную скриптом до гидрации
    setDark(t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("pc-theme", next ? "dark" : "light"); } catch {}
    window.dispatchEvent(new Event("pc-theme"));
  };
  return (
    <button type="button" onClick={toggle} className="grid size-11 place-items-center rounded-md border border-line bg-surface text-ink hover:border-ink"
      aria-label={dark ? "Включить светлую тему" : "Включить тёмную тему"}>
      {dark ? <IconSun /> : <IconMoon />}
    </button>
  );
}

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- закрываем меню при переходе
  useEffect(() => setOpen(false), [path]);
  if (path.startsWith("/map")) return null; // у карты своя панель
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <div className="wrap-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 font-display text-[0.95rem] font-bold" aria-label="Pollinator City, на главную">
          <Logo /> Pollinator City
        </Link>
        <nav aria-label="Разделы" className="hidden items-center gap-1 lg:flex">
          {HEADER_NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-pollen aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/me" aria-label="Кабинет" aria-current={isActive(path, "/me") ? "page" : undefined}
            className="hidden size-11 place-items-center rounded-md border border-line bg-surface text-ink hover:border-ink aria-[current=page]:border-pollen lg:grid">
            <IconUser />
          </Link>
          <ThemeToggle />
          <Link href="/scan" className="hidden min-h-11 items-center gap-2 rounded-full bg-pollen px-5 text-sm font-semibold text-[#1a1205] shadow-[0_6px_24px_-8px_rgba(242,182,50,.7)] transition-transform hover:-translate-y-px hover:brightness-110 lg:inline-flex">
            <IconScan size={18} />Проверить фото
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
                  className="flex min-h-11 items-center rounded-md px-3 font-medium aria-[current=page]:bg-surface aria-[current=page]:text-ink">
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
    <nav aria-label="Быстрые разделы" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const on = isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold ${on ? "text-ink" : "text-muted"}`}>
                <span className={`grid h-7 w-12 place-items-center rounded-full ${on ? "bg-pollen-soft text-pollen-ink" : ""}`}><Icon size={20} /></span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
