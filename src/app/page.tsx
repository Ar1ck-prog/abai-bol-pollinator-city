import Link from "next/link";
import { BeforeAfter, Counter, Reveal } from "@/components/home/Bits";
import { SiteIntro } from "@/components/home/SiteIntro";
import { Story } from "@/components/home/Story";
import { IconArrow, IconDoc, IconMap } from "@/components/icons";
import { CityIntro } from "@/components/intro/CityIntro";
import { PlantHere } from "@/components/intro/PlantHere";
import { ButtonLink, Simulated } from "@/components/ui";
import { getDistrict, getSummary } from "@/lib/data.server";
import { MONTH_IN, monthsInText, monthsText } from "@/lib/species";

const INTRO_SEEN = `try{if(sessionStorage.getItem("pc-intro")==="1")document.documentElement.dataset.introSeen="1"}catch(e){}`;

export default function Home() {
  const s = getSummary();
  const { recs } = getDistrict();
  return (
    <>
      {/* 0. Интро: видео по кругу, одна фраза, «Войти» со звуком. Уже видели в этой сессии — скрыто до гидрации. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN }} />
      <SiteIntro />

      {/* 1. Сезон глазами пчелы: сцена по прокрутке */}
      <CityIntro />

      {/* 1б. Посадите сами */}
      <PlantHere />

      {/* 2. Проблема и цифры */}
      <section aria-labelledby="problem-h" className="border-y border-line bg-surface py-16 lg:py-24">
        <div className="wrap-page">
          <Reveal>
            <h2 id="problem-h" className="max-w-[24ch] text-2xl font-bold sm:text-4xl">Деревьев в центре много, но цветут они почти все в мае–июле.</h2>
            <p className="mt-4 max-w-[60ch] text-lg text-muted">
              К августу липы и акации отцветают, и {monthsInText(s.gapMonths)} пчёлам в центре нечего есть. Тополя, карагачи и хвойные дают тень, но не корм.
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <dl className="mt-10 grid grid-cols-2 border-t border-line lg:grid-cols-4">
              <div className="flex flex-col-reverse justify-end gap-1 border-b border-line py-5 pr-4 lg:border-b-0 lg:border-r">
                <dt className="text-sm text-muted">деревьев на карте центра</dt>
                <dd className="m-0 font-display text-3xl font-medium sm:text-4xl tabular"><Counter to={s.trees} /></dd>
              </div>
              <div className="flex flex-col-reverse justify-end gap-1 border-b border-line py-5 pl-4 lg:border-b-0 lg:border-r">
                <dt className="text-sm text-muted">из них полезны пчёлам</dt>
                <dd className="m-0 font-display text-3xl font-medium sm:text-4xl tabular text-hungry-ink"><Counter to={s.usefulShare} suffix="%" /></dd>
              </div>
              <div className="flex flex-col-reverse justify-end gap-1 py-5 pr-4 lg:border-r lg:px-4">
                <dt className="text-sm text-muted">кормовой разрыв в районе</dt>
                <dd className="m-0 whitespace-nowrap font-display text-3xl font-medium text-hungry-ink sm:text-4xl">{monthsText(s.gapMonths)}</dd>
              </div>
              <div className="flex flex-col-reverse justify-end gap-1 py-5 pl-4">
                <dt className="text-sm text-muted">зелёных ячеек, откуда пчела в {MONTH_IN[s.hungryMonth]} долетает до корма: сейчас и после {recs.length} посадок</dt>
                <dd className="m-0 font-display text-3xl font-medium sm:text-4xl tabular">
                  <span className="text-hungry-ink">{s.reachBefore}%</span> <span className="text-muted" aria-hidden>→</span><span className="sr-only">, после посадок</span> <span className="text-fed-ink"><Counter to={s.reachAfter} suffix="%" /></span>
                </dd>
              </div>
            </dl>
          </Reveal>
          <Simulated className="mt-6">Положения деревьев из OpenStreetMap. Виды деревьев в прототипе смоделированы, пока не обработаны реальные снимки. Как считали, написано на странице <Link href="/how" className="underline underline-offset-4">«Как работает»</Link>.</Simulated>
        </div>
      </section>

      {/* 3. Как работает */}
      <section aria-labelledby="how-h" className="wrap-page py-16 lg:py-24">
        <Reveal className="mb-8 max-w-[60ch]">
          <h2 id="how-h" className="text-2xl font-bold sm:text-4xl">От снимка до цветущей улицы</h2>
          <p className="mt-3 text-lg text-muted">Четыре шага, через которые проходит каждый снимок.</p>
        </Reveal>
        <Story bloom={s.bloomByMonth} gaps={s.gapMonths} />
        <p className="mt-4"><Link href="/how" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">Подробно: данные, формулы, честные ограничения <IconArrow size={18} /></Link></p>
      </section>

      {/* 4. До и после */}
      <section aria-labelledby="ba-h" className="border-t border-line py-16 lg:py-24">
        <div className="wrap-page">
          <Reveal className="mb-8 max-w-[60ch]">
            <h2 id="ba-h" className="text-2xl font-bold sm:text-4xl">Та же улица после посадок</h2>
            <p className="mt-3 text-lg text-muted">Слева улица сейчас, справа после замены сухих карагачей и посадки медоносов вдоль арыка. Двигайте ползунок.</p>
          </Reveal>
          <BeforeAfter />
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {[["−4°C", "воздух в тени деревьев летом"], ["8 месяцев", "корма для пчёл подряд, с марта по октябрь"], ["5 из 5", "деревьев на улице полезны опылителям вместо 1 из 5"]].map(([v, l]) => (
              <div key={v} className="flex flex-col-reverse rounded-lg border border-line bg-surface px-4 py-3">
                <dt className="text-sm text-muted">{l}</dt><dd className="m-0 font-display text-2xl font-medium text-fed-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">Цифры относятся к иллюстрации улицы. Температура: оценка для примера; исследования городской тени дают снижение температуры воздуха на 2–4°C и поверхности асфальта до 10–15°C.</p>
        </div>
      </section>

      {/* 5. Призыв */}
      <section aria-labelledby="cta-h" className="wrap-page">
        <div className="rounded-xl bg-ink px-6 py-10 text-bg sm:px-10 sm:py-14">
          <h2 id="cta-h" className="max-w-[20ch] text-2xl font-bold sm:text-4xl">Прокрутите год на карте и найдите голодные зоны</h2>
          <p className="mt-3 max-w-[56ch] opacity-80">{recs.length} точек посадки уже подобраны. Посадите их в симуляторе и посмотрите, как растёт связность района.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Открыть карту</ButtonLink>
            <Link href="/report" className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-bg/30 px-5 font-semibold hover:border-bg"><IconDoc size={20} />Отчёт для акимата</Link>
          </div>
        </div>
      </section>
    </>
  );
}
