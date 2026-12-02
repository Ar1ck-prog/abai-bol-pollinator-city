import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { MONTH_SHORT, SEASON } from "./species";

// og-картинки (next/og, Satori): нужен статический TTF с кириллицей, woff2 Satori не читает.
const dir = join(process.cwd(), "src", "assets", "fonts");
export async function ogFonts() {
  const [display, semi, body] = await Promise.all([
    readFile(join(dir, "Unbounded-700.ttf")),
    readFile(join(dir, "Manrope-600.ttf")),
    readFile(join(dir, "Manrope-400.ttf")),
  ]);
  return [
    { name: "Unbounded", data: display, weight: 700 as const, style: "normal" as const },
    { name: "Manrope", data: semi, weight: 600 as const, style: "normal" as const },
    { name: "Manrope", data: body, weight: 400 as const, style: "normal" as const },
  ];
}

export const OG = { bg: "#F5F2EA", ink: "#1B231E", muted: "#5A6058", line: "#DCD5C6", pollen: "#E2A91B", violet: "#6A4BCF", violetSoft: "#ECE6FB", hungry: "#A8430C", hungrySoft: "#FBE3D3", fed: "#0B7A57" };

/** Плашка месяцев сезона для картинки: цветёт / пусто / нейтрально. */
export function OgMonths({ on, gaps }: { on: number[]; gaps: number[] }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {SEASON.map((m) => {
        const y = on.includes(m), g = !y && gaps.includes(m);
        return (
          <div key={m} style={{ display: "flex", width: 88, height: 52, borderRadius: 10, alignItems: "center", justifyContent: "center", fontSize: 24, fontFamily: "Manrope", fontWeight: 600, background: y ? OG.pollen : g ? OG.hungrySoft : "#EDE8DC", color: y ? "#1E1500" : g ? OG.hungry : OG.muted }}>
            {MONTH_SHORT[m]}
          </div>
        );
      })}
    </div>
  );
}

export function OgFrame({ children, footer }: { children: ReactNode; footer: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: OG.bg, padding: "56px 64px", fontFamily: "Manrope", color: OG.ink }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <svg width="44" height="44" viewBox="0 0 28 28"><ellipse cx="8.6" cy="8.2" rx="4.6" ry="2.7" transform="rotate(-32 8.6 8.2)" fill={OG.pollen} fillOpacity=".28" stroke={OG.pollen} strokeWidth="1.1" /><ellipse cx="19.4" cy="8.2" rx="4.6" ry="2.7" transform="rotate(32 19.4 8.2)" fill={OG.pollen} fillOpacity=".28" stroke={OG.pollen} strokeWidth="1.1" /><circle cx="14" cy="6.4" r="2.5" fill={OG.pollen} /><path d="M14 10.2l6.2 3.6v7.2L14 24.6l-6.2-3.6v-7.2z" fill="none" stroke={OG.pollen} strokeWidth="2" strokeLinejoin="round" /><path d="M9.4 16.4h9.2M9.4 19.6h9.2" stroke={OG.pollen} strokeWidth="1.6" strokeLinecap="round" /></svg>
        <div style={{ display: "flex", fontFamily: "Unbounded", fontSize: 30 }}>Hungry Bee</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: OG.muted, borderTop: `2px solid ${OG.line}`, paddingTop: 20 }}>
        <div style={{ display: "flex" }}>{footer}</div>
        <div style={{ display: "flex" }}>Abai Bol Hackathon 2026 · кейс 3</div>
      </div>
    </div>
  );
}
