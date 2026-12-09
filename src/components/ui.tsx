// Базовые компоненты дизайн-системы (DESIGN.md → Компоненты).
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "pollen" | "ink" | "violet" | "secondary" | "quiet";
type Size = "sm" | "md" | "lg";

const V: Record<Variant, string> = {
  pollen: "bg-pollen text-on-pollen border-pollen hover:brightness-105",
  ink: "bg-ink text-bg border-ink hover:opacity-90",
  // главное действие: тот же «медовый» цвет, что у кнопок на главной
  violet: "bg-[#ffb81c] text-[#1a1205] border-[#ffb81c] hover:bg-[#f7c75a] shadow-[0_10px_30px_-12px_rgba(255,184,28,.55)]",
  secondary: "bg-surface text-ink border-line hover:border-ink",
  quiet: "bg-transparent text-ink border-transparent hover:underline underline-offset-4",
};
const S: Record<Size, string> = {
  sm: "min-h-9 px-3 text-sm gap-1.5 rounded-md",
  md: "min-h-11 px-4 text-[0.9375rem] gap-2 rounded-md",
  lg: "min-h-12 px-5 text-base gap-2 rounded-lg",
};

export function btn(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center border font-semibold whitespace-nowrap transition-[filter,opacity,border-color,transform] duration-150 active:translate-y-px disabled:opacity-45 disabled:cursor-not-allowed disabled:active:translate-y-0 select-none ${V[variant]} ${S[size]} ${extra}`;
}

export function Button({ variant = "secondary", size = "md", className = "", ...p }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={btn(variant, size, className)} {...p} />;
}

export function ButtonLink({ variant = "secondary", size = "md", className = "", ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={btn(variant, size, className)} {...p} />;
}

export function Card({ className = "", ...p }: ComponentProps<"div">) {
  return <div className={`rounded-lg border border-line bg-surface p-4 sm:p-5 ${className}`} {...p} />;
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`eyebrow ${className}`}>{children}</p>;
}

/** Пометка для смоделированных данных (честность перед жюри). */
export function Simulated({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-baseline gap-2 text-xs text-muted ${className}`}>
      <span className="inline-block size-2 shrink-0 translate-y-[-1px] rounded-full bg-pollen" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function SectionHead({ eyebrow, title, children, className = "" }: { eyebrow: string; title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex max-w-[68ch] flex-col gap-3 ${className}`}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-2xl font-bold sm:text-4xl">{title}</h2>
      {children ? <div className="text-muted sm:text-lg">{children}</div> : null}
    </div>
  );
}
