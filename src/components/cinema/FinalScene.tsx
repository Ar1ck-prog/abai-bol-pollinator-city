"use client";

// Финал: цветущий луг — каким может стать центр. Призыв к действию поверх видео.
import Link from "next/link";
import { IconDoc, IconMap, IconScan } from "@/components/icons";
import { ButtonLink } from "@/components/ui";

type Props = { reachBefore: number; reachAfter: number; plantings: number };

export function FinalScene({ reachBefore, reachAfter, plantings }: Props) {
  return (
    <section data-scene="final" aria-labelledby="final-h" className="relative overflow-hidden text-white">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.6)_0%,rgba(0,0,0,.25)_35%,rgba(0,0,0,.35)_70%,rgba(0,0,0,.85)_100%)]" />
      <div className="wrap-page relative flex min-h-[100svh] flex-col justify-center py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f0be3e]">Финал · Что можно изменить</p>
        <h2 id="final-h" className="mt-4 max-w-[15ch] font-display text-[clamp(2.2rem,6.4vw,5.5rem)] font-bold leading-[0.98] tracking-[-0.03em]">
          Пусть город цветёт <span className="text-gild">до октября.</span>
        </h2>
        <div className="mt-10 grid max-w-4xl gap-6 border-t border-white/15 pt-8 sm:grid-cols-[1fr_1.6fr_1fr]">
          <div><p className="font-display text-4xl font-bold">{plantings}</p><p className="mt-1 text-sm text-white/65">точек посадки уже подобрано</p></div>
          <div><p className="whitespace-nowrap font-display text-4xl font-bold"><span className="text-white/50">{reachBefore}%</span> <span className="text-white/40" aria-hidden>→</span><span className="sr-only">, после посадок</span> <span className="text-[#5ed6ac]">{reachAfter}%</span></p><p className="mt-1 text-sm text-white/65">района, где пчела долетит до корма в голодный месяц</p></div>
          <div><p className="font-display text-4xl font-bold">8 мес.</p><p className="mt-1 text-sm text-white/65">корма подряд — цель для каждой соты</p></div>
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Открыть карту</ButtonLink>
          <ButtonLink href="/scan" size="lg" className="!border-white/25 !bg-white/10 !text-white backdrop-blur-md hover:!border-white"><IconScan size={20} />Сфотографировать улицу</ButtonLink>
          <Link href="/report" className="inline-flex min-h-12 items-center gap-2 rounded-lg px-4 font-semibold text-white/80 underline-offset-4 hover:text-white hover:underline"><IconDoc size={20} />Отчёт для акимата</Link>
        </div>
        <p className="mt-16 max-w-[80ch] font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-white/35">
          Видео: Pexels — K, Aleksei Mikhalchuk, Kmeel.com, Kestutis K., Hao Le, Wolfgang Weiser (бесплатная лицензия Pexels)
        </p>
      </div>
    </section>
  );
}
