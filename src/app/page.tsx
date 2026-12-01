import Link from "next/link";
import { SiteIntro } from "@/components/home/SiteIntro";
import { Slide, Slides } from "@/components/home/Slides";
import { IconArrow, IconDoc, IconMap, IconScan } from "@/components/icons";
import { getDistrict, getSummary } from "@/lib/data.server";
import { monthsInText, monthsText, photoOf, PLANTS } from "@/lib/species";

const INTRO_SEEN = `try{if(sessionStorage.getItem("pc-intro")==="1")document.documentElement.dataset.introSeen="1"}catch(e){}`;

const LETTERS = ["Я", "Ф", "М", "А", "М", "И", "И", "А", "С", "О", "Н", "Д"];

const SLIDES = [
  { id: "gorod", label: "Город" },
  { id: "problema", label: "Проблема" },
  { id: "kalendar", label: "Календарь" },
  { id: "kak", label: "Как работает" },
  { id: "sazhat", label: "Что сажать" },
  { id: "effekt", label: "Эффект" },
  { id: "vash-dvor", label: "Ваш двор" },
];

export default function Home() {
  const s = getSummary();
  const { recs } = getDistrict();
  const T = SLIDES.length;
  const gaps: readonly number[] = s.gapMonths;
  // цветение по месяцам: массив может быть с индексом-месяцем (13 эл.) или с 0 = январь
  const bloomAt = (m: number) => (s.bloomByMonth.length > 12 ? s.bloomByMonth[m] : s.bloomByMonth[m - 1]) ?? 0;
  const max = Math.max(1, ...Array.from({ length: 12 }, (_, i) => bloomAt(i + 1)));
  // что сажать: растения, которые цветут в голодные месяцы, самые полезные первыми
  const picks = PLANTS.filter((p) => p.bloom.some((m) => gaps.includes(m)))
    .sort((a, b) => b.value - a.value).slice(0, 4);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN }} />
      <SiteIntro />

      <Slides items={SLIDES}>
        {/* 1. Город */}
        <Slide id="gorod" n={1} total={T} label="Город" video="almaty-koktobe">
          <h1 className="mt-6 max-w-[14ch] text-[3rem] sm:text-[4.5rem] lg:text-[6rem]">
            Город цветёт. <em>Пчёлам нечего есть.</em>
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-white/80 sm:text-xl">
            В центре Алматы тысячи деревьев, но {monthsInText(s.gapMonths)} пчёлам здесь пусто. Мы находим голодные улицы и подсказываем, что посадить.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/map" className="btn-honey"><IconMap size={20} />Открыть карту</Link>
            <Link href="/scan" className="btn-line"><IconScan size={20} />Проверить фото улицы</Link>
          </div>
        </Slide>

        {/* 2. Проблема */}
        <Slide id="problema" n={2} total={T} label="Проблема" video="almaty-sunny">
          <h2 className="mt-6 max-w-[16ch] text-[2.6rem] sm:text-[4rem] lg:text-[5rem]">Зелено — <em>но не для пчёл</em></h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-white/80">
            Тополя, карагачи и хвойные дают тень, но не дают нектара. Липы и акации отцветают к августу.
          </p>
          <dl className="mt-10 grid max-w-[44rem] grid-cols-1 gap-y-6 border-t border-white/20 pt-8 sm:grid-cols-3">
            <div className="flex flex-col-reverse gap-1"><dt className="text-sm text-white/65">деревьев на карте центра</dt>
              <dd className="m-0 font-display text-5xl font-semibold tabular">{s.trees.toLocaleString("ru-RU")}</dd></div>
            <div className="flex flex-col-reverse gap-1"><dt className="text-sm text-white/65">из них кормят пчёл</dt>
              <dd className="m-0 font-display text-5xl font-semibold text-honey tabular">{s.usefulShare}%</dd></div>
            <div className="flex flex-col-reverse gap-1"><dt className="text-sm text-white/65">месяцы без корма</dt>
              <dd className="m-0 font-display text-5xl font-semibold italic">{monthsText(s.gapMonths)}</dd></div>
          </dl>
        </Slide>

        {/* 3. Календарь голода */}
        <Slide id="kalendar" n={3} total={T} label="Календарь" video="bumblebee-slowmo">
          <h2 className="mt-6 max-w-[16ch] text-[2.6rem] sm:text-[4rem] lg:text-[5rem]">Год пчелы <em>с дырой посередине осени</em></h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-white/80">
            Сколько полезных деревьев цветёт в каждом месяце. Заштрихованы месяцы, когда пчёлам нечего есть.
          </p>
          <figure className="mt-10 max-w-[40rem]">
            <div className="flex h-44 items-end gap-1.5 border-b border-white/30 sm:h-52 sm:gap-2" role="img"
              aria-label={`Цветение по месяцам. Без корма: ${monthsText(s.gapMonths)}.`}>
              {LETTERS.map((_, i) => {
                const m = i + 1, v = bloomAt(m), gap = gaps.includes(m);
                return (
                  <div key={m} className="flex h-full flex-1 items-end">
                    <span className={`block w-full rounded-t-sm ${gap ? "hatch-honey" : "bg-honey"}`}
                      style={{ height: `${gap ? 22 : Math.max(2, (v / max) * 100)}%`, opacity: gap || v ? 1 : 0.25 }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-1.5 font-mono text-[11px] text-white/65 sm:gap-2">
              {LETTERS.map((l, i) => <span key={i} className={`flex-1 text-center ${gaps.includes(i + 1) ? "font-semibold text-honey" : ""}`}>{l}</span>)}
            </div>
            <figcaption className="mt-4 text-sm text-white/65">▨ голод: {monthsText(s.gapMonths)}</figcaption>
          </figure>
        </Slide>

        {/* 4. Как работает */}
        <Slide id="kak" n={4} total={T} label="Как работает" photo="/media/img/street.webp">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <h2 className="mt-6 max-w-[16ch] text-[2.6rem] sm:text-[4rem] lg:text-[4.5rem]">Смотрим на город <em>глазами пчелы</em></h2>
              <ol className="mt-8 grid gap-5">
                {[
                  ["Фото улиц", "панорамы, машина с камерой и снимки жителей"],
                  ["Снимки сверху", "спутник показывает, где зелень, а где асфальт"],
                  ["ИИ узнаёт деревья", "вид, когда цветёт, кормит ли пчёл"],
                  ["Карта голода", "по месяцам видно, где пчёлам нечего есть"],
                ].map(([a, b], i) => (
                  <li key={a} className="flex gap-5">
                    <span className="font-display text-3xl italic text-honey tabular">{i + 1}</span>
                    <span><b className="block text-lg font-semibold">{a}</b><span className="text-white/70">{b}</span></span>
                  </li>
                ))}
              </ol>
            </div>
            <figure className="relative m-0 hidden overflow-hidden rounded-2xl border border-white/15 lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element -- кадр с разметкой в долях */}
              <img src="/media/img/scan-1.webp" alt="Улица Досмухамедова, 46: сирень у дома и табличка с адресом" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              {[
                { x: 0.14, y: 0.3, w: 0.48, h: 0.62, t: "сирень · корм в мае" },
                { x: 0.64, y: 0.08, w: 0.33, h: 0.24, t: "адрес прочитан" },
              ].map((b) => (
                <span key={b.t} className="absolute rounded-[3px] border-2 border-honey" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}>
                  <span className="absolute -top-px left-[-2px] -translate-y-full whitespace-nowrap rounded-t-[3px] bg-honey px-2 font-mono text-[11px] font-semibold leading-5 text-[#1a1205]">ИИ: {b.t}</span>
                </span>
              ))}
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 text-sm text-white/85">Фото команды, Алматы. Рамки — разметка ИИ.</figcaption>
            </figure>
          </div>
        </Slide>

        {/* 5. Что сажать */}
        <Slide id="sazhat" n={5} total={T} label="Что сажать" video="bee-blossom">
          <h2 className="mt-6 max-w-[16ch] text-[2.6rem] sm:text-[4rem] lg:text-[4.5rem]">Посадить то, что <em>цветёт, когда пусто</em></h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-white/80">
            ИИ подбирает медоносы под каждую голодную улицу. Эти закрывают {monthsText(s.gapMonths)}:
          </p>
          <ul className="mt-8 grid max-w-[44rem] gap-3 sm:grid-cols-2">
            {picks.map((p) => (
              <li key={p.id}>
                <Link href={`/plants/${p.id}`} className="flex items-center gap-4 rounded-2xl border border-white/15 bg-black/35 p-3 backdrop-blur-md transition-colors hover:border-honey">
                  {/* eslint-disable-next-line @next/next/no-img-element -- превью растения */}
                  <img src={photoOf(p.id)} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
                  <span className="min-w-0">
                    <b className="block font-display text-xl font-semibold">{p.name}</b>
                    <span className="block text-sm text-white/70">цветёт: {monthsText(p.bloom)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8"><Link href="/plants" className="btn-line">Все растения <IconArrow size={18} /></Link></div>
        </Slide>

        {/* 6. Эффект */}
        <Slide id="effekt" n={6} total={T} label="Эффект" video="meadow">
          <h2 className="mt-6 max-w-[16ch] text-[2.6rem] sm:text-[4rem] lg:text-[5rem]">После посадок — <em>корм до октября</em></h2>
          <p className="mt-5 max-w-[50ch] text-lg leading-relaxed text-white/80">
            Доля улиц центра, откуда пчела долетает до корма в самый голодный месяц: сейчас и после {recs.length} посадок, которые предлагает ИИ.
          </p>
          <p className="mt-10 flex items-baseline gap-5 font-display tabular">
            <span className="text-6xl font-semibold text-white/60 sm:text-7xl">{s.reachBefore}%</span>
            <span aria-hidden className="text-4xl text-white/50">→</span>
            <span className="sr-only">, после посадок</span>
            <span className="text-7xl font-semibold text-honey sm:text-8xl">{s.reachAfter}%</span>
          </p>
          <div className="mt-10"><Link href="/map" className="btn-honey"><IconMap size={20} />Посадить в симуляторе</Link></div>
        </Slide>

        {/* 7. Ваш двор */}
        <Slide id="vash-dvor" n={7} total={T} label="Ваш двор" video="bumblebee">
          <h2 className="mt-6 max-w-[14ch] text-[2.6rem] sm:text-[4rem] lg:text-[5rem]">Снимите свой двор — <em>карта станет точнее</em></h2>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/80">
            Каждое фото — новые деревья на карте. Для акимата собираем отчёт: где и что сажать в первую очередь.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/scan" className="btn-honey"><IconScan size={20} />Отправить фото двора</Link>
            <Link href="/report" className="btn-line"><IconDoc size={20} />Отчёт для акимата</Link>
          </div>
        </Slide>
      </Slides>
    </>
  );
}
