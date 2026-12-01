import Link from "next/link";
import { BeforeAfter, Reveal } from "@/components/home/Bits";
import { Story } from "@/components/home/Story";
import { IconArrow } from "@/components/icons";
import { BeeReel } from "@/components/cinema/BeeReel";
import { CinemaBackdrop } from "@/components/cinema/CinemaBackdrop";
import { CityChapter } from "@/components/cinema/CityChapter";
import { FinalScene } from "@/components/cinema/FinalScene";
import { VideoHero } from "@/components/cinema/VideoHero";
import { CityIntro } from "@/components/intro/CityIntro";
import { PlantHere } from "@/components/intro/PlantHere";
import { Simulated } from "@/components/ui";
import { getDistrict, getSummary } from "@/lib/data.server";

export default function Home() {
  const s = getSummary();
  const { recs } = getDistrict();
  const uselessShare = 100 - s.usefulShare;
  return (
    <div className="relative isolate">
      <CinemaBackdrop />
      {/* Пролог: макро пчелы на весь экран */}
      <VideoHero />

      {/* Глава 1: настоящий Алматы с высоты теряет цвет */}
      <CityChapter trees={s.trees} uselessShare={uselessShare} />

      {/* Глава 2: опылители */}
      <BeeReel />

      {/* Глава 3: сезон по данным — 3D-сцена города */}
      <CityIntro />

      {/* Глава 4: посадите сами */}
      <PlantHere />

      {/* Как работает */}
      <section aria-labelledby="how-h" className="bg-bg"><div className="wrap-page py-16 lg:py-24">
        <Reveal className="mb-8 max-w-[60ch]">
          <p className="eyebrow uppercase tracking-[0.12em]">Глава 5 · Технология</p>
          <h2 id="how-h" className="mt-2 text-2xl font-bold sm:text-4xl">От снимка до цветущей улицы</h2>
          <p className="mt-3 text-lg text-muted">Четыре шага, через которые проходит каждый снимок.</p>
        </Reveal>
        <Story bloom={s.bloomByMonth} gaps={s.gapMonths} />
        <p className="mt-4"><Link href="/how" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">Подробно: данные, формулы, честные ограничения <IconArrow size={18} /></Link></p>
        <Simulated className="mt-6">Положения деревьев из OpenStreetMap. Виды деревьев в прототипе смоделированы, пока не обработаны реальные снимки.</Simulated>
      </div></section>

      {/* До и после */}
      <section aria-labelledby="ba-h" className="border-t border-line bg-bg py-16 lg:py-24">
        <div className="wrap-page">
          <Reveal className="mb-8 max-w-[60ch]">
            <h2 id="ba-h" className="text-2xl font-bold sm:text-4xl">Та же улица после посадок</h2>
            <p className="mt-3 text-lg text-muted">Слева улица сейчас, справа после замены сухих карагачей и посадки медоносов вдоль арыка. Двигайте ползунок.</p>
          </Reveal>
          <BeforeAfter />
        </div>
      </section>

      {/* Финал */}
      <FinalScene reachBefore={s.reachBefore} reachAfter={s.reachAfter} plantings={recs.length} />
    </div>
  );
}
