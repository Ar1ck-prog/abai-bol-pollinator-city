"use client";

// «Как работает»: четыре шага и ОДНА sticky-сцена (в прототипе на телефоне все SVG дублировались).
// На телефоне сцена прилипает сверху секции, шаги прокручиваются под ней.
import { useEffect, useRef, useState } from "react";
import { StreetScene } from "../StreetScene";
import { DEMO_RESULT } from "@/lib/scan";
import { ALL_MONTHS, MONTH_SHORT, SEASON } from "@/lib/species";

const STEPS = [
  { tag: "Сбор данных", title: "Четыре источника снимков", text: "Дрон облетает район и видит дворы сверху. Машина с камерой снимает кадр каждые 15–25 м с GPS-меткой. Готовые уличные панорамы закрывают остальные улицы. Жители присылают фото туда, куда не проехать." },
  { tag: "Анализ ИИ", title: "Распознаём каждое дерево", text: "Компьютерное зрение находит деревья на снимке, определяет вид и состояние: здоровое, сухие ветки, повреждено. Каждое дерево получает координаты и оценку пользы для опылителей от 0 до 3." },
  { tag: "Рекомендации", title: "Закрываем пустые месяцы", text: "Сверяем цветение с календарём. В центре Алматы деревья отцветают к августу, и до октября пчёлам нечего есть. Подбираем медоносы именно на эти месяцы: иссоп, эхинацею, астру, фацелию." },
  { tag: "Результат", title: "Улица, где цветёт весь сезон", text: "Липы и софора вместо сухих карагачей, клумбы вдоль арыка, тень на тротуаре. Город получает конкретный план посадок, а пчёлы корм с марта по октябрь." },
];

function Sources() {
  const node = (x: number, y: number, label: string, icon: React.ReactNode) => (
    <g transform={`translate(${x},${y})`}>
      <circle r="52" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />{icon}
      <text y="80" textAnchor="middle" fontFamily="var(--font-manrope)" fontSize="17" fontWeight="700" fill="var(--ink)">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 800 450" className="h-full w-full" role="img" aria-label="Дрон, машина, панорамы и жители передают снимки в ИИ">
      <rect width="800" height="450" fill="var(--sunken)" />
      {[[170, 110], [170, 330], [630, 110], [630, 330]].map(([x, y]) => <path key={`${x}${y}`} className="story-flow" d={`M${x} ${y} L400 220`} stroke="var(--violet)" strokeWidth="3" fill="none" strokeDasharray="6 8" />)}
      <circle cx="400" cy="220" r="70" fill="var(--violet-soft)" stroke="var(--violet)" strokeWidth="3" />
      <text x="400" y="232" textAnchor="middle" fontFamily="var(--font-unbounded)" fontSize="34" fontWeight="700" fill="var(--violet)">ИИ</text>
      {node(170, 105, "Дрон", <g><path d="M-20 -14 20 14M20 -14 -20 14" stroke="var(--ink)" strokeWidth="4" />{[[-20, -14], [20, -14], [-20, 14], [20, 14]].map(([a, b]) => <ellipse key={`${a}${b}`} cx={a} cy={b} rx="11" ry="4" fill="var(--violet)" opacity=".6" />)}<rect x="-9" y="-7" width="18" height="14" rx="4" fill="var(--pollen)" /></g>)}
      {node(170, 325, "Машина · 20 м", <g><rect x="-30" y="-6" width="60" height="18" rx="6" fill="var(--violet)" /><path d="M-18 -6 l8 -12 h20 l8 12z" fill="var(--violet)" opacity=".8" /><rect x="-5" y="-26" width="10" height="8" rx="2" fill="var(--ink)" /><circle cx="-17" cy="13" r="6" fill="var(--ink)" /><circle cx="17" cy="13" r="6" fill="var(--ink)" /></g>)}
      {node(630, 105, "Панорамы", <g><circle cy="-10" r="17" fill="var(--violet-soft)" stroke="var(--violet)" strokeWidth="3" /><circle cy="-10" r="6" fill="var(--violet)" /><path d="M0 7 l-14 24 M0 7 l14 24 M0 7 v24" stroke="var(--ink)" strokeWidth="3" /></g>)}
      {node(630, 325, "Жители", <g><rect x="-17" y="-30" width="34" height="58" rx="7" fill="var(--ink)" /><rect x="-13" y="-24" width="26" height="44" rx="3" fill="#C6E8A0" /><circle cy="-6" r="8" fill="var(--fed)" /><rect x="-1.5" y="0" width="3" height="10" fill="#6B5A48" /></g>)}
    </svg>
  );
}

function Bloom({ bloom, gaps }: { bloom: number[]; gaps: number[] }) {
  const max = Math.max(1, ...SEASON.map((m) => bloom[m]));
  const add: Record<number, number> = { 8: 120, 9: 110, 10: 80 };
  return (
    <svg viewBox="0 0 800 450" className="h-full w-full" role="img" aria-label="Цветение полезных деревьев по месяцам: в сентябре и октябре пусто, посадки закрывают август–октябрь">
      <rect width="800" height="450" fill="var(--sunken)" />
      <text x="80" y="62" fontFamily="var(--font-manrope)" fontSize="20" fontWeight="700" fill="var(--ink)">Цветение за год</text>
      <text x="80" y="88" fontFamily="var(--font-manrope)" fontSize="15" fill="var(--muted)">жёлтое: деревья сейчас · фиолетовое: что добавят посадки</text>
      {ALL_MONTHS.map((m, i) => {
        const h = (bloom[m] / max) * 190, x = 80 + i * 55, gap = gaps.includes(m);
        return (
          <g key={m}>
            <rect x={x} y={330 - Math.max(3, h)} width="40" height={Math.max(3, h)} rx="6" fill={SEASON.includes(m) ? (gap ? "var(--hungry)" : "var(--t2)") : "var(--line)"} />
            {add[m] && <rect className="story-bar" x={x} y={330 - h - add[m]} width="40" height={add[m]} rx="6" fill="var(--violet)" style={{ animationDelay: `${(m - 8) * 0.15}s` }} />}
            <text x={x + 20} y="356" textAnchor="middle" fontFamily="var(--font-jetbrains)" fontSize="15" fill="var(--muted)">{MONTH_SHORT[m]}</text>
          </g>
        );
      })}
      <g fontFamily="var(--font-manrope)" fontSize="15" fontWeight="700"><rect x="480" y="380" width="250" height="40" rx="20" fill="var(--violet)" /><text x="605" y="406" textAnchor="middle" fill="var(--on-violet)">Иссоп · Эхинацея · Астра</text></g>
    </svg>
  );
}

export function Story({ bloom, gaps }: { bloom: number[]; gaps: number[] }) {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i)); }), { rootMargin: "-45% 0px -45% 0px" });
    steps.current.forEach((s) => s && io.observe(s));
    return () => io.disconnect();
  }, []);
  const scenes = [
    <Sources key="0" />,
    <div key="1" className="relative h-full w-full">
      <StreetScene uid="story" className="h-full w-full" />
      <div className="scan-beam" aria-hidden />
      {active === 1 && DEMO_RESULT.objects.map((o, i) => (
        <div key={i} className="scan-box absolute rounded-md border-2" aria-hidden
          style={{ left: `${o.box[0]}%`, top: `${o.box[1]}%`, width: `${o.box[2]}%`, height: `${o.box[3]}%`, borderColor: o.value >= 2 ? "#D99A0B" : /сух/.test(o.state) ? "#E0563B" : "var(--violet)", animationDelay: `${0.3 + i * 0.2}s` }} />
      ))}
    </div>,
    <Bloom key="2" bloom={bloom} gaps={gaps} />,
    <StreetScene key="3" after uid="story-after" className="h-full w-full" />,
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
      <div className="sticky top-16 z-10 -mx-4 self-start bg-bg px-4 pb-3 pt-2 sm:mx-0 sm:px-0 lg:top-24 lg:pt-0">
        <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-surface">
          {scenes.map((s, i) => (
            <div key={i} className={`story-scene absolute inset-0 transition-opacity duration-500 ${i === active ? "is-active opacity-100" : "opacity-0"}`} aria-hidden={i !== active}>{s}</div>
          ))}
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {STEPS.map((_, i) => <span key={i} className={`h-1 flex-1 origin-left rounded-full transition-colors duration-300 ${i <= active ? "bg-pollen" : "bg-line"}`} />)}
        </div>
      </div>
      <ol className="flex flex-col">
        {STEPS.map((s, i) => (
          <li key={s.title} ref={(el) => { steps.current[i] = el; }} data-i={i}
            className={`flex min-h-[46vh] flex-col justify-center gap-3 border-l-2 py-6 pl-4 transition-colors duration-300 lg:min-h-[62vh] ${i === active ? "border-pollen" : "border-transparent"}`}>
            <p className="font-mono text-xs tracking-[0.08em] text-pollen-ink">Шаг {i + 1} из 4 · {s.tag}</p>
            <h3 className="text-xl font-bold sm:text-2xl">{s.title}</h3>
            <p className="max-w-[52ch] text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
