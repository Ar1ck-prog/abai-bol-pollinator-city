import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MonthStrip } from "@/components/MonthStrip";
import { PlantPhoto } from "@/components/PlantPhoto";
import { IconArrow, IconMap } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { getSummary } from "@/lib/data.server";
import { DROUGHT_LABEL, KIND_LABEL, PLANTS, PLANT_BY_ID, SEASON, VALUE_LABEL, monthsInText, monthsText } from "@/lib/species";

export const dynamicParams = false;
export function generateStaticParams() {
  return PLANTS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/plants/[id]">): Promise<Metadata> {
  const p = PLANT_BY_ID[(await params).id];
  if (!p) return {};
  return {
    title: `${p.name} (${p.latin})`,
    description: `${p.name}: ${p.short}. Цветёт ${monthsText(p.bloom)}. Где сажать в Алматы и какие пустые месяцы закрывает.`,
    alternates: { canonical: `/plants/${p.id}` },
    openGraph: { images: [{ url: `/plants/${p.id}.jpg` }] },
  };
}

export default async function PlantPage({ params }: PageProps<"/plants/[id]">) {
  const p = PLANT_BY_ID[(await params).id];
  if (!p) notFound();
  const s = getSummary();
  const closes = p.bloom.filter((m) => s.gapMonths.includes(m));
  const zones = s.recs.filter((r) => r.plants.includes(p.id));
  // пара: что посадить рядом, чтобы закрыть оставшиеся месяцы сезона
  const rest = SEASON.filter((m) => !p.bloom.includes(m));
  const pair = PLANTS.filter((q) => q.id !== p.id).map((q) => ({ q, hit: q.bloom.filter((m) => rest.includes(m) && s.gapMonths.includes(m)).length + q.bloom.filter((m) => rest.includes(m)).length * 0.1 }))
    .filter((x) => x.hit > 0).sort((a, b) => b.hit - a.hit).slice(0, 3).map((x) => x.q);

  return (
    <article className="wrap-page pb-8 pt-6 sm:pt-10">
      <nav aria-label="Хлебные крошки" className="mb-5 text-sm text-muted">
        <Link href="/plants" className="hover:text-ink">Медоносы</Link> <span aria-hidden>/</span> <span aria-current="page" className="text-ink">{p.name}</span>
      </nav>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <PlantPhoto id={p.id} alt={`${p.name}, ${p.latin}`} sizes="(min-width:1024px) 580px, 100vw" className="aspect-[4/3] rounded-xl" priority />
        <div>
          <p className="font-mono text-xs text-pollen-ink">{KIND_LABEL[p.kind]}{p.form !== KIND_LABEL[p.kind] ? ` · ${p.form}` : ""}</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{p.name}</h1>
          <p className="mt-1 italic text-muted">{p.latin}</p>
          <p className="mt-4 text-lg">{p.short[0].toUpperCase() + p.short.slice(1)}.</p>
          <div className="mt-6">
            <p className="mb-2 text-sm font-semibold">Когда цветёт</p>
            <MonthStrip on={p.bloom} gaps={s.gapMonths} label={`${p.name} цветёт`} />
            <p className="mt-2 text-sm text-muted">
              {closes.length ? <>Закрывает кормовой разрыв района {monthsInText(closes)}.</> : <>Цветёт в сезон, когда корм в районе уже есть: усиливает его, но разрыв {monthsInText(s.gapMonths)} не закрывает.</>}
            </p>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
            {[["Польза для пчёл", VALUE_LABEL[p.value]], ["Засухоустойчивость", DROUGHT_LABEL[p.drought]], ["Свет", p.sun === "full" ? "солнце" : "полутень"], ["Происхождение", p.origin]].map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse justify-end gap-0.5 bg-surface px-3 py-2.5"><dt className="text-xs text-muted">{k}</dt><dd className="m-0 font-semibold">{v}</dd></div>
            ))}
          </dl>
        </div>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-3">
        <section aria-labelledby="where-h">
          <h2 id="where-h" className="text-xl font-bold">Где сажать</h2>
          <p className="mt-3 text-muted">{p.where}</p>
        </section>
        <section aria-labelledby="care-h">
          <h2 id="care-h" className="text-xl font-bold">Уход</h2>
          <p className="mt-3 text-muted">{p.care}</p>
        </section>
        <section aria-labelledby="zones-h">
          <h2 id="zones-h" className="text-xl font-bold">На карте района</h2>
          {zones.length ? (
            <ul className="mt-3 space-y-2">
              {zones.map((z) => (
                <li key={z.index}>
                  <Link href={`/map?zone=${z.index}`} className="flex items-start gap-3 rounded-md border border-line bg-surface p-3 hover:border-ink">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-violet-soft font-mono text-xs font-semibold text-violet">{z.index}</span>
                    <span className="text-sm"><b className="block font-semibold">{z.short}</b><span className="text-muted">закрывает {monthsText(z.closed)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-muted">В рекомендованных точках сейчас не выбран: там нужнее растения на другие месяцы. Его можно посадить самому в симуляторе.</p>}
          <ButtonLink href="/map" variant="secondary" className="mt-4"><IconMap size={18} />Открыть карту</ButtonLink>
        </section>
      </div>

      {pair.length > 0 && (
        <section aria-labelledby="pair-h" className="mt-12 border-t border-line pt-10">
          <h2 id="pair-h" className="text-xl font-bold">С чем сажать рядом, чтобы закрыть сезон</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {pair.map((q) => (
              <li key={q.id}>
                <Link href={`/plants/${q.id}`} className="flex h-full flex-col gap-2 rounded-lg border border-line bg-surface p-3 hover:border-ink">
                  <span className="flex items-center justify-between gap-2 font-semibold">{q.name}<IconArrow size={16} /></span>
                  <MonthStrip on={q.bloom} gaps={s.gapMonths} label={`${q.name} цветёт`} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
