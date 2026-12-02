import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MonthStrip } from "@/components/MonthStrip";
import { IconMap } from "@/components/icons";
import { ButtonLink, Simulated } from "@/components/ui";
import { ShareButtons } from "@/components/zone/ShareButtons";
import { getSummary } from "@/lib/data.server";
import { KIND_LABEL, PLANT_BY_ID, monthsText, photoOf } from "@/lib/species";

export const dynamicParams = false;
export function generateStaticParams() {
  return getSummary().recs.map((r) => ({ id: String(r.index) }));
}

export async function generateMetadata({ params }: PageProps<"/zone/[id]">): Promise<Metadata> {
  const { id } = await params;
  const r = getSummary().recs.find((x) => x.index === Number(id));
  if (!r) return {};
  const title = `Зона ${r.index}: ${r.short}`;
  const description = `Посадить ${r.plants.map((p) => PLANT_BY_ID[p]?.name).join(", ")}: закроет ${monthsText(r.closed)}, когда пчёлам здесь нечего есть.`;
  return { title, description, alternates: { canonical: `/zone/${r.index}` }, openGraph: { title, description }, twitter: { title, description } };
}

export default async function ZonePage({ params }: PageProps<"/zone/[id]">) {
  const { id } = await params;
  const r = getSummary().recs.find((x) => x.index === Number(id));
  if (!r) notFound();
  return (
    <article className="wrap-page max-w-3xl pb-8 pt-8 sm:pt-12">
      <p className="flex items-center gap-3 text-sm text-muted">
        <span className="grid size-9 place-items-center rounded-full border-2 border-violet bg-violet-soft font-mono font-semibold text-violet">{r.index}</span>
        {r.hungry ? "Зелёная, но голодная зона" : "Точка посадки медоносов"} · центр Алматы
      </p>
      <h1 className="mt-4 text-2xl font-bold sm:text-4xl">Посадка {r.place}</h1>
      <p className="mt-4 text-lg text-muted">Сейчас в радиусе 180 м пчёлам нечего есть: {monthsText(r.gaps)}. Посадка закроет {r.closed.length} из этих месяцев.</p>
      <div className="mt-5"><MonthStrip on={r.closed} gaps={r.gaps} label="Месяцы, которые закроет посадка" /></div>
      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {r.plants.map((id) => {
          const p = PLANT_BY_ID[id];
          return (
            <li key={id}>
              <Link href={`/plants/${id}`} className="flex h-full items-center gap-3 rounded-lg border border-line bg-surface p-2 hover:border-ink sm:flex-col sm:items-start">
                <Image src={photoOf(id)} alt="" width={240} height={160} sizes="(min-width:640px) 240px, 64px" className="size-16 rounded-md object-cover sm:h-28 sm:w-full" />
                <span className="font-semibold leading-tight">{p.name}<small className="block font-mono text-xs font-normal text-muted">{KIND_LABEL[p.kind]} · {monthsText(p.bloom)}</small></span>
              </Link>
            </li>
          );
        })}
      </ul>
      {r.replace && <p className="mt-5 text-sm">Рядом много тополей и карагачей: при плановой замене лучше сажать липу или софору.</p>}
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href={`/map?zone=${r.index}`} variant="pollen" size="lg"><IconMap size={20} />Открыть на карте</ButtonLink>
        <ShareButtons index={r.index} title={`Зона ${r.index}: ${r.short}`} />
      </div>
      <Simulated className="mt-8">Точка рассчитана по карте OpenStreetMap; корм учитывается только у деревьев с подтверждённым видом.</Simulated>
    </article>
  );
}
