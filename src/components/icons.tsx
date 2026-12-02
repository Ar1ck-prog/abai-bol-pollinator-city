// Собственный набор иконок: штрих 1.75, скруглённые концы (DESIGN.md → Иконки).
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = ({ size = 20, ...p }: P) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p,
});

export const Logo = ({ size = 28, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden {...p}>
    <ellipse cx="8.6" cy="8.2" rx="4.6" ry="2.7" transform="rotate(-32 8.6 8.2)" fill="var(--pollen)" fillOpacity=".28" stroke="var(--pollen)" strokeWidth="1.1" /><ellipse cx="19.4" cy="8.2" rx="4.6" ry="2.7" transform="rotate(32 19.4 8.2)" fill="var(--pollen)" fillOpacity=".28" stroke="var(--pollen)" strokeWidth="1.1" /><circle cx="14" cy="6.4" r="2.5" fill="var(--pollen)" /><path d="M14 10.2l6.2 3.6v7.2L14 24.6l-6.2-3.6v-7.2z" fill="none" stroke="var(--pollen)" strokeWidth="2" strokeLinejoin="round" /><path d="M9.4 16.4h9.2M9.4 19.6h9.2" stroke="var(--pollen)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
export const IconMap = (p: P) => (<svg {...base(p)}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></svg>);
export const IconLeaf = (p: P) => (<svg {...base(p)}><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" /><path d="M5 19 13 11" /></svg>);
export const IconScan = (p: P) => (<svg {...base(p)}><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M4 12h16" /></svg>);
export const IconUser = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const IconHome = (p: P) => (<svg {...base(p)}><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /></svg>);
export const IconMenu = (p: P) => (<svg {...base(p)}><path d="M4 7h16M4 12h16M4 17h10" /></svg>);
export const IconClose = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconSun = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>);
export const IconMoon = (p: P) => (<svg {...base(p)}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" /></svg>);
export const IconPlay = (p: P) => (<svg {...base(p)}><path d="M7 5v14l12-7z" fill="currentColor" /></svg>);
export const IconPause = (p: P) => (<svg {...base(p)}><path d="M8 5v14M16 5v14" strokeWidth={3} /></svg>);
export const IconArrow = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconPlus = (p: P) => (<svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>);
export const IconMinus = (p: P) => (<svg {...base(p)}><path d="M5 12h14" /></svg>);
export const IconLayers = (p: P) => (<svg {...base(p)}><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></svg>);
export const IconSearch = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>);
export const IconShare = (p: P) => (<svg {...base(p)}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" /></svg>);
export const IconCube = (p: P) => (<svg {...base(p)}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></svg>);
export const IconCamera = (p: P) => (<svg {...base(p)}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>);
export const IconPin = (p: P) => (<svg {...base(p)}><path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>);
export const IconSpark = (p: P) => (<svg {...base(p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>);
export const IconDoc = (p: P) => (<svg {...base(p)}><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></svg>);
export const IconDownload = (p: P) => (<svg {...base(p)}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>);
export const IconTree = (p: P) => (<svg {...base(p)}><circle cx="12" cy="9" r="6" /><path d="M12 15v6M9 21h6" /></svg>);
export const IconFlower = (p: P) => (<svg {...base(p)}><circle cx="12" cy="9" r="2" /><path d="M12 7c0-3 3-4 3-1s-3 3-3 3M12 7c0-3-3-4-3-1s3 3 3 3M14 9c3 0 4 3 1 3s-3-3-3-3M10 9c-3 0-4 3-1 3s3-3 3-3M12 11v10M12 17c-2-2-5-2-6-1M12 19c2-2 5-2 6-1" /></svg>);
export const IconGrass = (p: P) => (<svg {...base(p)}><path d="M3 20h18M6 20c0-5-1-8-3-10M10 20c0-6 1-10 3-13M14 20c0-4 1-7 4-9M19 20c0-3 0-5 2-7" /></svg>);
export const IconDrop = (p: P) => (<svg {...base(p)}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" /></svg>);
export const IconCheck = (p: P) => (<svg {...base(p)}><path d="m5 12 5 5 9-10" /></svg>);
export const IconCoin = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="8" /><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4M12 7.5v1.5M12 15.5V17" /></svg>);
export const IconCompare = (p: P) => (<svg {...base(p)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 2v20" /><path d="M7 9l-2 3 2 3M17 9l2 3-2 3" /></svg>);
export const IconCursor = (p: P) => (<svg {...base(p)}><path d="m5 3 14 7-6 2-2 6z" /></svg>);
export const IconExpand = (p: P) => (<svg {...base(p)}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>);
export const IconBee = ({ size = 20, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
    <ellipse cx="9" cy="7" rx="4" ry="2.6" fill="currentColor" opacity=".35" transform="rotate(-25 9 7)" />
    <ellipse cx="15" cy="7" rx="4" ry="2.6" fill="currentColor" opacity=".35" transform="rotate(25 15 7)" />
    <ellipse cx="12" cy="14" rx="5" ry="6" fill="var(--pollen)" stroke="var(--ink)" strokeWidth="1.2" />
    <path d="M7.4 12.5h9.2M7.4 15.5h9.2" stroke="var(--ink)" strokeWidth="1.6" />
  </svg>
);
