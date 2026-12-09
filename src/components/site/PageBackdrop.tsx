import type { ReactNode } from "react";

/**
 * Фон внутренней страницы в стиле главной: фото сверху растворяется в цвете сайта,
 * поверх — тёплый янтарный свет. Текст и карточки лежат над ним.
 */
export function PageShell({ src, pos = "center", children }: { src: string; pos?: string; children: ReactNode }) {
  return (
    <div className="relative isolate">
      <div aria-hidden className="page-backdrop print:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- декоративный фон, без оптимизации */}
        <img src={src} alt="" decoding="async" fetchPriority="low" style={{ objectPosition: pos }} />
      </div>
      {children}
    </div>
  );
}
