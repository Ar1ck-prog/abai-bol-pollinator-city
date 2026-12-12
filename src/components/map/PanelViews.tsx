"use client";

import Image from "next/image";
import Link from "next/link";
import { MonthStrip } from "../MonthStrip";
import { PlantPhoto } from "../PlantPhoto";
import { IconCheck, IconShare, IconSpark } from "../icons";
import { btn } from "../ui";
import type { DistrictData } from "@/lib/district.client";
import type { Meta } from "@/lib/model";
import { BEE_REACH, toLL, type CellStats, type Corridors, type District, type Planting, type Recommendation } from "@/lib/model";
import { PLACE_HOW, PLACE_LABEL, SCENT, amountText, placeType, planItems, scentRoute } from "@/lib/plan";
import { KIND_LABEL, MONTH_IN, PLANTS, PLANT_BY_ID, SEASON, TREE_SPECIES, VALUE_LABEL, monthsText, photoOf, plural } from "@/lib/species";
import type { AreaView, Selection } from "./controller";
import { AiAdvice } from "./AiAdvice";

const CTX = ["отдельное дерево", "аллея вдоль улицы и арыка", "зелёный массив"];
const SRC: [number, string][] = [[8, "фото жителя"], [16, "наблюдение GBIF"]];
const fmt = (ll: [number, number]) => `${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`;

const DIRS = ["севера", "северо-востока", "востока", "юго-востока", "юга", "юго-запада", "запада", "северо-запада"];

/** Ближайшая ячейка, где в месяце m есть корм: расстояние по прямой и откуда летит пчела. */
function nearestFood(model: DistrictData, stats: CellStats[], from: number, m: number, meta: Meta) {
  const a = model.cells[from];
  if (!a) return null;
  let best = -1, bd = Infinity;
  stats.forEach((s, i) => {
    if (i === from || model.cells[i].wet || s.f[m] <= 0) return;
    const c = model.cells[i], d = Math.hypot(c.cx - a.cx, c.cy - a.cy);
    if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) return null;
  const b = model.cells[best];
  // y растёт к югу; угол от точки корма к нашей точке → откуда прилетит пчела
  const ang = (Math.atan2(b.cx - a.cx, -(b.cy - a.cy)) * 180) / Math.PI;
  const dir = DIRS[Math.round(((ang + 360) % 360) / 45) % 8];
  const name = b.park >= 0 ? meta.parks[b.park]?.n : b.street >= 0 ? meta.names[b.street] : null;
  return { m: Math.round(bd / 10) * 10, dir, name };
}

const compass = (dx: number, dy: number) => DIRS[Math.round((((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360) / 45) % 8];

/** Наш разбор точки: почему здесь, что делать, как она встраивается в ароматный маршрут, что изменится. */
function RecSolution({ r, recs, model, stats, meta }: { r: Recommendation; recs: Recommendation[]; model: DistrictData | null; stats: CellStats[] | null; meta: Meta }) {
  const st = stats?.[r.cell], c = model?.cells[r.cell];
  const fed = st ? SEASON.filter((m) => st.f[m] > 0).length : null;
  const road = c?.road ?? 0;
  const worst = r.gaps.length ? r.gaps[r.gaps.length - 1] : null;
  const near = model && stats && worst ? nearestFood(model, stats, r.cell, worst, meta) : null;

  // диагноз — только факты из расчёта
  const why: string[] = [];
  why.push(`Нет корма в ${r.gaps.length} из ${SEASON.length} месяцев сезона: ${monthsText(r.gaps)}.`);
  if (worst) why.push(near ? `В ${MONTH_IN[worst]} ближайший корм в ≈ ${near.m} м${near.m > 600 ? " — дальше, чем летают дикие пчёлы" : ""}.` : `В ${MONTH_IN[worst]} корма нет во всём районе — эта точка его создаёт.`);
  if (st) why.push(st.green ? `Рядом ${st.green} растений, полезных пчёлам ${st.useful}${r.replace ? `; тополей и карагачей ${st.poor}` : ""}.` : "Рядом почти нет зелени.");

  // решение — по типу места: что, сколько и где именно
  const place = placeType(c);
  const items = planItems(r.plants, r.gaps, place);

  // ароматный маршрут: соседи этой точки по маршруту (тот же маршрут, по которому летают пчёлы)
  const route = scentRoute(recs);
  const scented = r.plants.filter((p) => SCENT[p.id]);
  const legs = route.legs.filter((l) => l.from === r.index || l.to === r.index).map((l) => {
    const other = recs.find((o) => o.index === (l.from === r.index ? l.to : l.from))!;
    return { ...l, other: other.index, m: Math.round(l.len / 10) * 10, dir: compass(other.x - r.x, other.y - r.y).replace(/а$/, "") };
  });
  const after = fed != null ? Math.min(SEASON.length, fed + r.closed.length) : null;

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-sans text-sm font-bold">Почему здесь</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{why.map((w) => <li key={w}>{w}</li>)}</ul>
      </div>
      <div className="rounded-lg border border-violet/30 bg-violet-soft/40 p-3">
        <h3 className="font-sans text-sm font-bold">Решение: {PLACE_LABEL[place]}</h3>
        <p className="mt-1 text-muted">{place === "road" ? `Под дорогами ${road}% ячейки. ` : ""}{PLACE_HOW[place]}</p>
        <table className="mt-2 w-full text-left text-xs">
          <caption className="sr-only">Что, сколько и где сажать</caption>
          <thead className="text-muted"><tr><th className="pb-1 font-normal">Что</th><th className="pb-1 font-normal">Сколько</th><th className="pb-1 font-normal">Закрывает</th></tr></thead>
          <tbody>
            {items.map((it) => {
              const p = PLANT_BY_ID[it.plantId];
              return (
                <tr key={it.plantId} className="border-t border-violet/15 align-top">
                  <td className="py-1 pr-2"><b className="font-semibold">{p.name}</b><span className="block text-muted">{it.spot}{it.scent ? ` · пахнет: ${it.scent}` : ""}</span></td>
                  <td className="whitespace-nowrap py-1 pr-2 tabular">≈ {it.amount} {it.unit}</td>
                  <td className="py-1">{it.closes.length ? monthsText(it.closes) : <span className="text-muted">цветёт {monthsText(p.bloom)}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-1.5 text-xs text-muted">Итого ≈ {amountText(items)}. Объёмы примерные, перед посадкой точку проверяют на месте.</p>
        {r.replace && <p className="mt-1 text-muted">При плановой замене тополя и карагачи заменить на липу или софору.</p>}
      </div>
      <div className="rounded-lg border border-pollen/40 bg-pollen-soft/40 p-3">
        <h3 className="font-sans text-sm font-bold">Ароматный маршрут</h3>
        <p className="mt-1 text-muted">
          {scented.length
            ? <>Точка — ароматный маячок: {scented.map((p) => p.name.toLowerCase()).join(", ")} {scented.length > 1 ? "пахнут сильно и тянут" : "пахнет сильно и тянет"} пчёл с улицы.</>
            : <>Добавьте к посадке чабрец или иссоп бордюром — сделаете точку ароматным маячком.</>}
          {" "}Пахнут только сами цветы, никаких приманок для роя.
        </p>
        {legs.length > 0 && (
          <ul className="mt-1.5 space-y-1 text-muted">
            {legs.map((l) => (
              <li key={`${l.from}-${l.to}`}>
                Сосед по маршруту — точка №{l.other}, ≈ {l.m} м к {l.dir}у:{" "}
                {l.gap
                  ? <>дальше {BEE_REACH} м, между ними {l.bridges.length} {plural(l.bridges.length, ["маячок-мостик", "маячка-мостика", "маячков-мостиков"])}.</>
                  : <span className="text-fed-ink">пчела долетит.</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {after != null && (
        <p><b>Результат:</b> корм по сезону <b className="tabular">{fed} → {after} из {SEASON.length}</b> месяцев.</p>
      )}
    </div>
  );
}

function PlaceLinks({ ll }: { ll: [number, number] }) {
  const [lng, lat] = ll;
  return (
    <span className="flex flex-wrap gap-x-3">
      <a href={`https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=18/${lat.toFixed(5)}/${lng.toFixed(5)}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">OpenStreetMap ↗</a>
      <a href={`https://www.google.com/maps/@${lat.toFixed(6)},${lng.toFixed(6)},180m/data=!3m1!1e3`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">спутник ↗</a>
    </span>
  );
}

function FoodFacts({ model, stats, cell, month, meta }: { model: DistrictData | null; stats: CellStats[] | null; cell: number; month: number; meta: Meta }) {
  if (!model || !stats || !stats[cell]) return null;
  const st = stats[cell], c = model.cells[cell];
  const m = SEASON.includes(month as never) ? month : 8;
  const fed = SEASON.filter((x) => st.f[x] > 0).length;
  const near = st.f[m] > 0 ? null : nearestFood(model, stats, cell, m, meta);
  return (
    <>
      <Row k="Корм по сезону"><b className="tabular">{fed} из {SEASON.length}</b> месяцев (март–октябрь)</Row>
      <Row k="Растений в 180 м">{st.green}, полезных {st.useful}{st.green ? ` (${Math.round((st.useful / st.green) * 100)}%)` : ""}</Row>
      <Row k="Под дорогами">{c.road}% ячейки{c.street >= 0 && meta.names[c.street] ? `, ${meta.names[c.street]}` : ""}</Row>
      {st.f[m] > 0
        ? <Row k={`Корм в ${MONTH_IN[m]}`}>есть прямо здесь</Row>
        : <Row k={`До корма в ${MONTH_IN[m]}`}>{near ? <>≈ {near.m} м{near.name ? ` — ${near.name}` : ""}; пчела летит сюда с {near.dir}{near.m > 600 ? " (дальше, чем летают дикие пчёлы)" : ""}</> : "в районе корма нет"}</Row>}
    </>
  );
}

function ValueBadge({ v }: { v: number }) {
  const cls = ["bg-sunken text-muted", "bg-sunken text-ink", "bg-pollen-soft text-pollen-ink", "bg-t3 text-white"][v];
  return <span className={`rounded-sm px-1.5 py-0.5 font-mono text-xs ${cls}`}>{VALUE_LABEL[v]}</span>;
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (<><dt className="text-muted">{k}</dt><dd className="m-0 min-w-0">{children}</dd></>);
}

/** Цифры по городу или району под центром карты: меняются при движении карты и посадках. */
function AreaStats({ v, month }: { v: AreaView; month: number }) {
  const active = SEASON.includes(month as never);
  const gap = SEASON.filter((m) => v.fed[m - 1] === 0);
  const fedNow = v.fed[month - 1] ?? 0;
  const share = v.greenCells ? Math.round((fedNow / v.greenCells) * 100) : 0;
  const hungry = v.greenCells ? Math.round((v.greenCells - Math.min(...SEASON.map((m) => v.fed[m - 1]))) / v.greenCells * 100) : 0;
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-sans text-base font-bold">{v.name}</h2>
        <span className="text-xs text-muted tabular">{v.km2.toLocaleString("ru-RU")} км²</span>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        {[
          [v.trees.toLocaleString("ru-RU"), "деревьев на карте", ""],
          [v.greenCells.toLocaleString("ru-RU"), "зелёных клеток 200 × 200 м", ""],
          [gap.length ? monthsText(gap) : "нет", "кормовой разрыв", gap.length ? "text-hungry-ink" : "text-fed-ink"],
          [`${hungry}%`, "зелёных клеток хоть месяц без корма", hungry ? "text-hungry-ink" : "text-fed-ink"],
        ].map(([val, l, c]) => (
          <div key={l} className="flex flex-col-reverse justify-end gap-0.5 bg-surface px-3 py-2.5">
            <dt className="text-xs text-muted">{l}</dt>
            <dd className={`m-0 font-display text-xl font-medium tabular ${c}`}>{val}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">
        {active
          ? <>В {MONTH_IN[month]} корм есть в <b className="text-ink tabular">{fedNow.toLocaleString("ru-RU")}</b> из {v.greenCells.toLocaleString("ru-RU")} зелёных клеток ({share}%).{v.planted ? <> Ваши посадки добавили корм {v.planted.toLocaleString("ru-RU")} {plural(v.planted, ["клетке", "клеткам", "клеткам"])}.</> : null} Двигайте карту — цифры считаются по району в центре экрана; отдалите — по всей Алматы.</>
          : <>Зимой пчёлы не летают. Двигайте карту — цифры считаются по району в центре экрана.</>}
      </p>
    </>
  );
}

export function DistrictView({ view, district, base, month, recs, onRec, coverage, grownRecs }: {
  view: AreaView | null; district: District; base: District; month: number; recs: Recommendation[]; onRec: (i: number) => void; coverage: number; grownRecs: Set<number>;
}) {
  const active = SEASON.includes(month as never);
  if (view && view.scope !== "centre") return (
    <div className="space-y-5">
      <AreaStats v={view} month={month} />
      <Legend />
      <p className="text-sm text-muted">Точки посадки и ароматный маршрут рассчитаны для центра — нажмите «⤢», чтобы открыть его.</p>
      <Link href="/report" className={btn("ink", "md", "w-full")}>Отчёт по точкам посадки</Link>
    </div>
  );
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        {[
          [district.trees.toLocaleString("ru-RU"), "деревьев на карте", ""],
          [`${base.usefulShare}%`, "из них полезны пчёлам", "text-hungry-ink"],
          [monthsText(base.gapMonths), "кормовой разрыв", "text-hungry-ink"],
          [`${district.hungryShare}%`, "зелёных зон «голодные»", district.hungryShare < base.hungryShare ? "text-fed-ink" : "text-hungry-ink"],
        ].map(([v, l, c]) => (
          <div key={l} className="flex flex-col-reverse justify-end gap-0.5 bg-surface px-3 py-2.5">
            <dt className="text-xs text-muted">{l}</dt>
            <dd className={`m-0 font-display text-xl font-medium tabular ${c}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">
        {active
          ? <>В {MONTH_IN[month]} пчела находит корм в {coverage}% ячеек района. Деревья отцветают к августу, поэтому конец лета и осень закрываем травами и клумбами.</>
          : <>Зимой пчёлы не летают. Голые лиственные деревья показаны контуром: видно, где весной первыми дадут корм ива, урюк и крокусы.</>}
      </p>
      <Legend />
      <RouteSummary recs={recs} />
      <div>
        <h2 className="font-sans text-sm font-bold">Решения: где и что сажать</h2>
        <p className="mb-2 mt-0.5 text-xs text-muted">Нажмите на точку — откроется разбор: почему здесь, что сделать, ароматный маршрут и результат. Пчёлы на карте летают по этому маршруту.</p>
        <ol className="space-y-1">
          {recs.map((r) => (
            <li key={r.index}>
              <button type="button" onClick={() => onRec(r.index)} className="grid w-full grid-cols-[28px_1fr] items-start gap-2 rounded-md p-2 text-left hover:bg-sunken">
                <span className={`grid size-7 place-items-center rounded-full font-mono text-xs font-semibold ${grownRecs.has(r.index) ? "bg-violet text-on-violet" : "bg-violet-soft text-violet"}`}>
                  {grownRecs.has(r.index) ? <IconCheck size={14} /> : r.index}
                </span>
                <span className="text-sm leading-snug">
                  {r.plants.map((p) => p.name).join(", ")}
                  <span className="block text-xs text-muted">{r.short} · закрывает {monthsText(r.closed)}{r.hungry ? " · голодная зона" : ""}</span>
                  <span className="mt-0.5 block text-xs font-semibold text-violet">Разбор и решение →</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <Link href="/report" className={btn("ink", "md", "w-full")}>Отчёт для акимата по этим точкам</Link>
      <p className="flex items-baseline gap-2 text-xs text-muted">
        <span className="inline-block size-2 shrink-0 rounded-full bg-pollen" aria-hidden />
        Положения деревьев из OpenStreetMap. Корм считается только по деревьям с подтверждённым видом (наблюдения GBIF и фото жителей).
      </p>
    </div>
  );
}

/** Ароматный маршрут целиком: сколько точек, длина, где рвётся и в какие месяцы на нём есть корм. */
function RouteSummary({ recs }: { recs: Recommendation[] }) {
  if (recs.length < 2) return null;
  const r = scentRoute(recs);
  return (
    <section aria-labelledby="route-h" className="rounded-lg border border-pollen/40 bg-pollen-soft/40 p-3 text-sm">
      <h2 id="route-h" className="font-sans text-sm font-bold">Ароматный маршрут пчёл</h2>
      <p className="mt-1 text-muted">Точки посадки соединены по порядку: {r.order.map((i) => `№${i}`).join(" → ")}. Пахнут сами цветы (шалфей, чабрец, иссоп, липа, акация), без приманок.</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted">Точек на маршруте</dt><dd className="m-0 tabular">{r.order.length}, ароматных {r.scented}</dd>
        <dt className="text-muted">Длина</dt><dd className="m-0 tabular">≈ {(r.length / 1000).toFixed(1).replace(".", ",")} км</dd>
        <dt className="text-muted">Маячков-мостиков</dt><dd className="m-0 tabular">{r.bridgesNeeded}</dd>
        <dt className="text-muted">Корм на маршруте</dt><dd className="m-0">{monthsText(r.months)}</dd>
      </dl>
      {r.gaps > 0 && (
        <p className="mt-2 text-xs text-muted">
          Пчела летает за кормом на {BEE_REACH} м, а большие точки стоят дальше друг от друга. Поэтому между ними ставим {r.bridgesNeeded} {plural(r.bridgesNeeded, ["маячок-мостик", "маячка-мостика", "маячков-мостиков"])}: клумба чабреца или иссопа 2–3 м² у подъезда или на газоне. С ними шаг маршрута не больше {BEE_REACH} м.
        </p>
      )}
      {r.emptyMonths.length > 0 && <p className="mt-1 text-xs text-muted">В {r.emptyMonths.map((m) => MONTH_IN[m]).join(", ")} на маршруте ничего не цветёт: весной пчёл кормят цветущие деревья (ива, урюк, яблоня), а маршрут закрывает лето и осень.</p>}
    </section>
  );
}

export function Legend() {
  return (
    <div className="space-y-2 text-xs text-muted">
      <p className="font-semibold text-ink">Корм в выбранный месяц</p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        <li className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] border border-hungry bg-[repeating-linear-gradient(135deg,var(--heat-0)_0_2px,transparent_2px_5px)]" aria-hidden />нет корма (штрих)</li>
        <li className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] bg-[var(--heat-1)]" aria-hidden />мало</li>
        <li className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] bg-[var(--heat-2)]" aria-hidden />есть</li>
        <li className="flex items-center gap-2"><i className="size-3.5 rounded-[3px] bg-[var(--heat-3)]" aria-hidden />много</li>
      </ul>
      <p className="pt-1 font-semibold text-ink">Деревья: польза для пчёл</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {["нет (тополь, карагач, хвойные)", "низкая", "средняя", "высокая"].map((l, v) => (
          <li key={l} className="flex items-center gap-1.5"><i className={`rounded-full ${v >= 2 ? "size-3" : "size-2.5"}`} style={{ background: `var(--t${v})` }} aria-hidden />{l}</li>
        ))}
        <li className="flex items-center gap-1.5"><i className="size-2.5 rounded-full opacity-50" style={{ background: "var(--muted)" }} aria-hidden />вид не определён</li>
        <li className="flex items-center gap-1.5"><i className="size-2.5 rounded-full border-[1.5px] border-surface" style={{ background: "var(--violet)" }} aria-hidden />вид подтвердили жители по фото</li>
        <li className="flex items-center gap-1.5"><i className="h-0 w-4 border-t-2 border-dotted" style={{ borderColor: "#ffb81c" }} aria-hidden />ароматный маршрут</li>
        <li className="flex items-center gap-1.5"><i className="size-2.5 rounded-full border-2 bg-surface" style={{ borderColor: "#ffb81c" }} aria-hidden />маячок-мостик (клумба 2–3 м²)</li>
      </ul>
    </div>
  );
}

export function DetailView({ sel, meta, recs, model, stats, plantings, month, grown, onGrow, onShare, onRemove, onPlantHere, onPlantAt }: {
  sel: Selection; meta: Meta; recs: Recommendation[]; model: DistrictData | null; stats: CellStats[] | null; plantings: Planting[]; month: number;
  grown: Set<number>; onGrow: (i: number) => void; onShare: (i: number) => void; onRemove: (id: string) => void; onPlantHere: (cell: number) => void;
  onPlantAt: (ll: [number, number], ids?: string[]) => void;
}) {
  if (!sel) {
    return <p className="text-sm text-muted">Нажмите на дерево, ячейку сетки или фиолетовую метку рекомендации: здесь появится, что распознал ИИ и чего не хватает пчёлам.</p>;
  }
  if (sel.kind === "tree") {
    const t = sel.props, sp = TREE_SPECIES[t.s] ?? TREE_SPECIES.nv;
    const where = t.pk >= 0 ? meta.parks[t.pk]?.n : CTX[t.c];
    if (sp.unknown) {
      return (
        <div className="space-y-3 text-sm">
          <p className="eyebrow">Дерево · OpenStreetMap</p>
          <h2 className="font-display text-lg font-medium sm:text-xl">Вид не определён</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
            <Row k="Где">{where}{t.st >= 0 && meta.names[t.st] ? `, ${meta.names[t.st]}` : ""}</Row>
            <Row k="Координаты"><span className="font-mono text-xs">{fmt(sel.lngLat)}</span></Row>
            <Row k="Источник">положение — OpenStreetMap</Row>
          </dl>
          <p className="text-muted">Какое это дерево, пока никто не подтвердил, поэтому в расчёт корма оно не входит. Сфотографируйте его — ИИ определит вид, и карта станет точнее.</p>
          <Link href="/scan" className={btn("secondary", "md", "w-full")}>Сфотографировать дерево</Link>
        </div>
      );
    }
    return (
      <div className="space-y-3 text-sm">
        <PlantPhoto id={t.s} alt={sp.name} sizes="(min-width:1024px) 360px, 100vw" className="-mx-4 -mt-1 aspect-video sm:-mx-5" />
        <p className="eyebrow text-violet">Дерево · {t.src & 8 ? "вид подтверждён жителями" : "вид подтверждён"}</p>
        <h2 className="font-display text-lg font-medium sm:text-xl">{sp.name}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          <Row k="Польза для пчёл"><ValueBadge v={sp.value} /></Row>
          <Row k="Где">{where}{t.st >= 0 && meta.names[t.st] ? `, ${meta.names[t.st]}` : ""}</Row>
          <Row k="Координаты"><span className="font-mono text-xs">{fmt(sel.lngLat)}</span></Row>
          <Row k="Источник">
            {t.v && /^https:\/\/www\.gbif\.org\//.test(t.v)
              ? <a href={t.v} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">наблюдение GBIF</a>
              : SRC.filter(([b]) => t.src & b).map(([, s]) => s).join(", ") || "OpenStreetMap"}
          </Row>
        </dl>
        <p className="text-muted">Цветение</p>
        {sp.bloom.length ? <MonthStrip on={sp.bloom} current={month} label={`${sp.name} цветёт`} /> : <p className="text-muted">не цветёт (хвойное)</p>}
        {sp.value === 0 && <p className="text-muted">При плановой замене предлагаем липу или софору: они дают тень и корм в июне–августе.</p>}
      </div>
    );
  }
  if (sel.kind === "rec") {
    const r = recs.find((x) => x.index === sel.id);
    if (!r) return null;
    const ll = toLL(meta, r.x, r.y);
    const done = grown.has(r.index);
    return (
      <div className="space-y-3 text-sm">
        <p className="eyebrow text-violet">Рекомендация №{r.index}</p>
        <h2 className="font-display text-lg font-medium sm:text-xl">Посадка {r.place}</h2>
        <MonthStrip on={done ? r.closed : []} gaps={r.gaps} label="Пустые месяцы в точке" />
        <RecSolution r={r} recs={recs} model={model} stats={stats} meta={meta} />
        <ul className="space-y-1.5">
          {r.plants.map((p) => (
            <li key={p.id}>
              <Link href={`/plants/${p.id}`} className="flex items-center gap-3 rounded-md bg-violet-soft p-1.5 hover:outline-1 hover:outline-violet">
                <Image src={photoOf(p.id)} alt="" width={48} height={48} className="size-12 shrink-0 rounded-sm object-cover" />
                <span className="min-w-0 font-semibold leading-tight">{p.name}<small className="block font-mono text-xs font-normal text-muted">{KIND_LABEL[p.kind]} · цветёт {monthsText(p.bloom)}</small></span>
              </Link>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          <Row k="Приоритет">№{r.index} из {recs.length}</Row>
          <Row k="Эффект">закрывает {r.closed.length} из {r.gaps.length} пустых месяцев</Row>
          <Row k="Координаты"><span className="font-mono text-xs">{fmt(ll)}</span></Row>
          <Row k="Проверить"><PlaceLinks ll={ll} /></Row>
        </dl>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => onGrow(r.index)} disabled={done} className={btn("violet", "md", "flex-1")}>
            {done ? <><IconCheck size={18} />Посажено</> : <><IconSpark size={18} />Посадить и показать рост</>}
          </button>
          <button type="button" onClick={() => onShare(r.index)} className={btn("secondary", "md")} aria-label={`Поделиться зоной ${r.index}`}><IconShare size={18} />Поделиться</button>
        </div>
      </div>
    );
  }
  if (sel.kind === "cell") {
    if (!model || !stats) return <p className="text-sm text-muted" role="status">Считаю корм в ячейке…</p>;
    const c = model.cells[sel.id], st = stats[sel.id], b = model.base[sel.id];
    if (!c) return null;
    const on = SEASON.filter((m) => st.f[m] > 0);
    const gaps = SEASON.filter((m) => st.f[m] <= 0);
    const before = SEASON.filter((m) => b.f[m] > 0).length;
    return (
      <div className="space-y-3 text-sm">
        <p className="eyebrow">Ячейка сетки 80 × 80 м</p>
        <h2 className="font-display text-lg font-medium sm:text-xl">{c.park >= 0 ? meta.parks[c.park]?.n : c.street >= 0 ? meta.names[c.street] : "Квартал"}</h2>
        {c.wet ? <p className="text-muted">Река или водоём: в расчёте корма не участвует.</p> : (
          <>
            <p className="text-muted">Месяцы, когда в радиусе 180 м что-то цветёт для пчёл:</p>
            <MonthStrip on={on} gaps={gaps} current={month} label="Корм в ячейке" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <FoodFacts model={model} stats={stats} cell={sel.id} month={month} meta={meta} />
              {on.length !== before && <Row k="После посадок"><span className="text-fed-ink">было {before} мес. корма, стало {on.length}</span></Row>}
              <Row k="Проверить"><PlaceLinks ll={toLL(meta, c.cx, c.cy)} /></Row>
            </dl>
            <AiAdvice input={{ district: "", place: c.park >= 0 ? meta.parks[c.park]?.n ?? "" : c.street >= 0 ? meta.names[c.street] ?? "" : "", trees: 0, ha: 0, verified: 0, food: on.reduce((a, m) => a | (1 << (m - 1)), 0) }}
              onPlant={(ids) => onPlantAt(toLL(meta, c.cx, c.cy), ids)} />
            <button type="button" onClick={() => onPlantHere(sel.id)} className={btn("secondary", "md", "w-full press")}>Посадить здесь в симуляторе</button>
          </>
        )}
      </div>
    );
  }
  if (sel.kind === "city") {
    const c = sel.info;
    const has = (mask: number, m: number) => (mask >> (m - 1)) & 1;
    const on = SEASON.filter((m) => has(c.food, m)), gaps = SEASON.filter((m) => !has(c.food, m));
    const before = SEASON.filter((m) => has(c.base, m)).length;
    return (
      <div className="space-y-3 text-sm">
        <p className="eyebrow">Ячейка города 200 × 200 м</p>
        <h2 className="font-display text-lg font-medium sm:text-xl">{c.district ? `${c.district} район` : "Алматы"}</h2>
        {!c.green && !on.length ? (
          <p className="text-muted">По OpenStreetMap зелени здесь почти нет. Посадка здесь даст корм там, где его не было.</p>
        ) : (
          <>
            <p className="text-muted">Месяцы, когда здесь цветёт подтверждённый корм для пчёл:</p>
            <MonthStrip on={on} gaps={gaps} current={month} label="Корм в ячейке" />
          </>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          <Row k="Деревьев">{c.trees}</Row>
          <Row k="Зелень">{c.ha.toLocaleString("ru-RU")} га</Row>
          <Row k="Вид подтверждён">{c.verified ? `${c.verified} деревьев (GBIF)` : "ни у одного"}</Row>
          {on.length !== before && <Row k="После посадок"><span className="text-fed-ink">было {before} мес. корма, стало {on.length}</span></Row>}
          <Row k="Проверить"><PlaceLinks ll={c.ll} /></Row>
        </dl>
        {!c.verified && c.trees > 0 && <p className="text-muted">Виды деревьев здесь никто не подтвердил, поэтому в корм они не входят. Сфотографируйте их — карта станет точнее.</p>}
        <AiAdvice input={{ district: c.district ?? "", trees: c.trees, ha: c.ha, verified: c.verified, food: c.food }} onPlant={(ids) => onPlantAt(c.ll, ids)} />
        <button type="button" onClick={() => onPlantAt(c.ll)} className={btn("secondary", "md", "w-full press")}>Посадить здесь в симуляторе</button>
      </div>
    );
  }
  if (sel.kind === "car" || sel.kind === "pano") {
    const p = sel.props;
    return (
      <div className="space-y-3 text-sm">
        <p className="eyebrow">{sel.kind === "car" ? "Кадр из машины" : "Готовая панорама"}</p>
        <h2 className="font-mono text-xl">#{sel.kind === "pano" ? "P-" : ""}{p.f}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          <Row k="Улица">{meta.names[p.n] ?? "без названия"}</Row>
          <Row k="Зелень в кадре"><span className="font-mono">{p.g}%</span></Row>
          <Row k="Шаг съёмки">{sel.kind === "car" ? "20 м, GPS-метка" : "≈ 50 м, архив панорам"}</Row>
        </dl>
      </div>
    );
  }
  if (sel.kind === "planting") {
    const p = plantings.find((x) => x.id === sel.id);
    const pl = p ? PLANT_BY_ID[p.plantId] : null;
    if (!p || !pl) return <p className="text-sm text-muted">Посадка удалена.</p>;
    const group = p.recIndex ? plantings.filter((x) => x.recIndex === p.recIndex) : p.hub ? plantings.filter((x) => x.hub === p.hub) : [p];
    return (
      <div className="space-y-3 text-sm">
        <p className="eyebrow text-violet">{p.source === "rec" ? `Посадка по рекомендации №${p.recIndex}` : group.length > 1 ? "Ваша посадка · умный подбор" : "Ваша посадка"}</p>
        {group.map((g) => {
          const q = PLANT_BY_ID[g.plantId];
          return (
            <div key={g.id} className="flex items-center gap-3">
              <Image src={photoOf(q.id)} alt="" width={56} height={56} className="size-14 rounded-md object-cover" />
              <div><p className="font-semibold">{q.name}</p><p className="font-mono text-xs text-muted">{KIND_LABEL[q.kind]} · цветёт {monthsText(q.bloom)}</p></div>
            </div>
          );
        })}
        {p.source === "user" && <button type="button" onClick={() => onRemove(p.id)} className={btn("secondary", "sm")}>Убрать посадку</button>}
      </div>
    );
  }
  return null;
}

function Stat({ label, a, b, unit = "%" }: { label: string; a: number; b: number; unit?: string }) {
return (
  <div className="bg-surface px-3 py-2.5">
    <p className="text-xs text-muted">{label}</p>
    <p className="font-display text-lg font-medium tabular">
      <span className="text-muted">{a}{unit}</span> <span aria-hidden>→</span><span className="sr-only">стало</span> <span className={b > a ? "text-fed-ink" : b < a ? "text-hungry-ink" : ""}>{b}{unit}</span>
    </p>
  </div>
);
}

export function SimView({ plantId, setPlantId, placing, setPlacing, plantings, corrBase, corr, coverageBase, coverage, district, base, onAllRecs, onReset, corrMonth }: {
  plantId: string; setPlantId: (id: string) => void; placing: boolean; setPlacing: (b: boolean) => void;
  plantings: Planting[]; corrBase: Corridors; corr: Corridors; coverageBase: number; coverage: number;
  district: District; base: District; onAllRecs: () => void; onReset: () => void; corrMonth: number;
}) {
  const user = plantings.filter((p) => p.source === "user").length;
  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted">Нажмите на карту в любом месте Алматы, чтобы посадить. Сетка, коридоры и цифры пересчитываются сразу.</p>
      <div role="radiogroup" aria-label="Что сажаем" className="grid grid-cols-3 gap-1.5">
        <button type="button" role="radio" aria-checked={plantId === "auto"} onClick={() => { setPlantId("auto"); setPlacing(true); }}
          className={`press col-span-3 flex items-center gap-3 rounded-md border p-2.5 text-left ${plantId === "auto" ? "border-violet bg-violet-soft" : "border-line hover:border-muted"}`}>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md bg-pollen text-on-pollen">✦</span>
          <span><b className="block text-sm">Умный подбор</b><span className="text-xs text-muted">сам выберет 1–3 растения под пустые месяцы этого места, сначала сен–окт</span></span>
        </button>
        {PLANTS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={plantId === p.id} onClick={() => { setPlantId(p.id); setPlacing(true); }}
            className={`flex flex-col items-center gap-1 rounded-md border p-1.5 text-center text-xs leading-tight ${plantId === p.id ? "border-violet bg-violet-soft" : "border-line hover:border-muted"}`}>
            <Image src={photoOf(p.id)} alt="" width={64} height={48} className="h-10 w-full rounded-sm object-cover" />
            {p.name}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setPlacing(!placing)} aria-pressed={placing} className={btn(placing ? "violet" : "secondary", "md", "w-full")}>
        {placing ? "Посадка включена · выключить" : "Включить режим посадки"}
      </button>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        <Stat label={`Связность в ${MONTH_IN[corrMonth]}`} a={corrBase.reach} b={corr.reach} />
        <Stat label="Корм по сезону" a={coverageBase} b={coverage} />
        <Stat label="Голодные зелёные зоны" a={base.hungryShare} b={district.hungryShare} />
        <Stat label="Отдельных сетей корма" a={corrBase.networks} b={corr.networks} unit="" />
      </div>
      <p className="text-xs text-muted">
        Связность: доля зелёных ячеек, откуда пчела в {MONTH_IN[corrMonth]} долетает до корма не дальше 300 м. Коридоры между посадками (до 600 м) можно включить в «Слоях». Как считается, на странице <Link href="/how#corridors" className="underline underline-offset-2">«Как работает»</Link>.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onAllRecs} className={btn("ink", "sm")}>Посадить все 8 рекомендаций</button>
        <button type="button" onClick={onReset} disabled={!plantings.length} className={btn("secondary", "sm")}>Сбросить ({plantings.length})</button>
      </div>
      {user > 0 && <p className="text-xs text-muted">Ваших посадок: {user}. Нажмите на росток на карте, чтобы убрать его.</p>}
    </div>
  );
}
