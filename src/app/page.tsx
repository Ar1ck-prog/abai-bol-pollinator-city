import Link from "next/link";
import type React from "react";
import { CountUp } from "@/components/home/CountUp";
import { SiteIntro } from "@/components/home/SiteIntro";
import { Slide, Slides } from "@/components/home/Slides";
import { IconArrow, IconCoin, IconDoc, IconMap, IconScan } from "@/components/icons";
import { getDistrict, getSummary } from "@/lib/data.server";
import { RULES_TEXT } from "@/lib/points";
import { SHOP } from "@/lib/shop";
import { monthsInText, monthsText, photoOf, PLANTS } from "@/lib/species";

const INTRO_SEEN = `try{if(sessionStorage.getItem("pc-intro")==="1")document.documentElement.dataset.introSeen="1"}catch(e){}`;

/** Фоновое видео всех слайдов (public/video/<имя>.mp4, кадр-заставка в posters/). */
const BG_VIDEO = "bees-field";

const LETTERS = ["Я", "Ф", "М", "А", "М", "И", "И", "А", "С", "О", "Н", "Д"];
const MONTHS_FULL = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

const SLIDES = [
  { id: "gorod", label: "Город" },
  { id: "problema", label: "Проблема" },
  { id: "kalendar", label: "Календарь" },
  { id: "kak", label: "Как работает" },
  { id: "sazhat", label: "Что сажать" },
  { id: "aromat", label: "Ароматные маршруты" },
  { id: "effekt", label: "Эффект" },
  { id: "bally", label: "Баллы" },
  { id: "vash-dvor", label: "Ваш двор" },
];

// ароматные медоносы из каталога: пахнут сильно и цветут во второй половине лета
const SCENT = ["chabrec", "shalfey", "issop"] as const;

export default function Home() {
  const s = getSummary();
  const { recs } = getDistrict();
  const T = SLIDES.length;
  const n = (id: string) => SLIDES.findIndex((x) => x.id === id) + 1;
  const gaps: readonly number[] = s.gapMonths;
  // цветение по месяцам: массив может быть с индексом-месяцем (13 эл.) или с 0 = январь
  const bloomAt = (m: number) => (s.bloomByMonth.length > 12 ? s.bloomByMonth[m] : s.bloomByMonth[m - 1]) ?? 0;
  const max = Math.max(1, ...Array.from({ length: 12 }, (_, i) => bloomAt(i + 1)));
  // что сажать: растения, которые цветут в голодные месяцы, самые полезные первыми
  const picks = PLANTS.filter((p) => p.bloom.some((m) => gaps.includes(m)))
    .sort((a, b) => b.value - a.value).slice(0, 4);
  const scent = PLANTS.filter((p) => (SCENT as readonly string[]).includes(p.id));

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN }} />
      <SiteIntro />

      <Slides items={SLIDES} video={BG_VIDEO}>
        {/* Город */}
        <Slide id="gorod" n={n("gorod")} total={T} label="Город">
          <h1 className="slide-title mt-5 max-w-[14ch]">Город цветёт. <em>Пчёлам нечего есть.</em></h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/80 sm:text-xl">
            В центре Алматы тысячи деревьев, но {monthsInText(s.gapMonths)} пчёлам здесь пусто. Мы находим голодные улицы и подсказываем, что посадить.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/map" className="btn-honey"><IconMap size={20} />Открыть карту</Link>
            <Link href="/scan" className="btn-line"><IconScan size={20} />Проверить фото улицы</Link>
          </div>
        </Slide>

        {/* Проблема */}
        <Slide id="problema" n={n("problema")} total={T} label="Проблема">
          <h2 className="slide-title mt-5 max-w-[16ch]">Зелено — <em>но не для пчёл</em></h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-white/80">
            Тополя, карагачи и хвойные дают тень, но не дают нектара. Липы и акации отцветают к августу.
          </p>
          <dl className="stagger mt-8 grid max-w-[48rem] grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass flex flex-col-reverse gap-1 p-5" style={{ "--i": 0 } as React.CSSProperties}><dt className="text-sm text-white/65">деревьев на карте центра</dt>{" "}
              <dd className="m-0 font-display text-5xl font-semibold tabular"><CountUp to={s.trees} /></dd></div>
            <div className="glass flex flex-col-reverse gap-1 p-5" style={{ "--i": 1 } as React.CSSProperties}><dt className="text-sm text-white/65">из них кормят пчёл</dt>{" "}
              <dd className="m-0 font-display text-5xl font-semibold text-honey tabular"><CountUp to={s.usefulShare} suffix=" %" /></dd></div>
            <div className="glass flex flex-col-reverse gap-1 p-5" style={{ "--i": 2 } as React.CSSProperties}><dt className="text-sm text-white/65">месяцы без корма</dt>{" "}
              <dd className="m-0 font-display text-4xl font-semibold italic text-honey">{monthsText(s.gapMonths)}</dd></div>
          </dl>
        </Slide>

        {/* Календарь голода */}
        <Slide id="kalendar" n={n("kalendar")} total={T} label="Календарь">
          <h2 className="slide-title-sm mt-5 max-w-[16ch]">Год пчелы <em>с дырой посередине осени</em></h2>
          <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-white/80">
            Сколько полезных деревьев цветёт в каждом месяце. Заштрихованы месяцы, когда пчёлам нечего есть.
          </p>
          <figure className="glass mt-8 max-w-[40rem] p-5">
            {/* график только для глаз; те же данные словами — в списке для скринридеров и поисковиков */}
            <div aria-hidden className="flex h-[min(13rem,22vh)] items-end gap-1.5 border-b border-white/30 sm:gap-2">
              {LETTERS.map((_, i) => {
                const m = i + 1, v = bloomAt(m), gap = gaps.includes(m);
                return (
                  <div key={m} className="flex h-full flex-1 items-end">
                    <span className={`cal-bar block w-full rounded-t-sm ${gap ? "hatch-honey" : "bg-honey"}`}
                      style={{ height: `${gap ? 22 : Math.max(2, (v / max) * 100)}%`, opacity: gap || v ? 1 : 0.25, "--m": i } as React.CSSProperties} />
                  </div>
                );
              })}
            </div>
            <div aria-hidden className="mt-2 flex gap-1.5 font-mono text-[11px] text-white/65 sm:gap-2">
              {LETTERS.map((l, i) => <span key={i} data-l={l} className={`cal-l flex-1 text-center ${gaps.includes(i + 1) ? "font-semibold text-honey" : ""}`} />)}
            </div>
            <ul className="sr-only">
              {MONTHS_FULL.map((name, i) => (
                <li key={name}>{name}: {gaps.includes(i + 1) ? "корма нет" : `цветут ${bloomAt(i + 1)} полезных деревьев`}</li>
              ))}
            </ul>
            <figcaption className="mt-3 text-sm text-white/65"><span aria-hidden>▨ </span>Голод: {monthsText(s.gapMonths)}</figcaption>
          </figure>
        </Slide>

        {/* Как работает */}
        <Slide id="kak" n={n("kak")} total={T} label="Как работает">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <h2 className="slide-title-sm mt-5 max-w-[16ch]">Смотрим на город <em>глазами пчелы</em></h2>
              <ol className="steps stagger mt-7 grid gap-4">
                {[
                  ["Фото улиц", "панорамы, машина с камерой и снимки жителей"],
                  ["Снимки сверху", "спутник показывает, где зелень, а где асфальт"],
                  ["ИИ узнаёт деревья", "вид, когда цветёт, кормит ли пчёл"],
                  ["Карта голода", "по месяцам видно, где пчёлам нечего есть"],
                ].map(([a, b], i) => (
                  <li key={a} className="flex gap-5" style={{ "--i": i } as React.CSSProperties}>
                    <span aria-hidden className="step-n w-6 font-display text-3xl italic text-honey tabular" />
                    <span><b className="block text-lg font-semibold">{a}</b>{" "}<span className="text-white/70">{b}</span></span>
                  </li>
                ))}
              </ol>
            </div>
            <figure className="relative m-0 hidden w-fit justify-self-center overflow-hidden rounded-2xl border border-white/15 lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element -- кадр с разметкой в долях */}
              <img src="/media/img/scan-1.webp" alt="Улица Досмухамедова, 46: сирень у дома и табличка с адресом" loading="lazy" className="block aspect-[4/3] max-h-[56vh] w-auto object-cover" />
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

        {/* Что сажать */}
        <Slide id="sazhat" n={n("sazhat")} total={T} label="Что сажать">
          <h2 className="slide-title-sm mt-5 max-w-[16ch]">Посадить то, что <em>цветёт, когда пусто</em></h2>
          <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-white/80">
            ИИ подбирает медоносы под каждую голодную улицу. Эти закрывают {monthsText(s.gapMonths)}:
          </p>
          <ul className="stagger mt-7 grid max-w-[44rem] gap-3 sm:grid-cols-2">
            {picks.map((p, i) => (
              <li key={p.id} style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/plants/${p.id}`} className="glass flex items-center gap-4 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- превью растения */}
                  <img src={photoOf(p.id)} alt="" loading="lazy" className="hex size-16 shrink-0 object-cover" />
                  <span className="min-w-0">
                    <b className="block font-display text-xl font-semibold">{p.name}</b>
                    <span className="block text-sm text-white/70">цветёт: {monthsText(p.bloom)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-7"><Link href="/plants" className="btn-line">Все растения <IconArrow size={18} /></Link></div>
        </Slide>

        {/* Ароматные маршруты */}
        <Slide id="aromat" n={n("aromat")} total={T} label="Ароматные маршруты">
          <h2 className="slide-title-sm mt-5 max-w-[17ch]">Запах — это <em>дорога для пчелы</em></h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-white/80">
            Пчела ищет корм по запаху. Мы сажаем пахучие медоносы цепочкой клумб от парка к голодной улице:
            пчела перелетает от одной к другой и находит путь туда, где корма раньше не было.
          </p>
          <ol className="steps stagger mt-7 grid max-w-[46rem] gap-3 sm:grid-cols-3">
            {[
              ["Парк", "откуда летят пчёлы"],
              ["Клумба каждые 150–200 м", "чабрец, шалфей, иссоп"],
              ["Голодная улица", "новые посадки медоносов"],
            ].map(([a, b], i) => (
              <li key={a} className="glass p-4" style={{ "--i": i } as React.CSSProperties}>
                <span aria-hidden className="step-k font-mono text-[11px] uppercase tracking-[0.16em] text-honey" />
                <b className="mt-1 block font-display text-xl font-semibold">{a}</b>{" "}
                <span className="text-sm text-white/70">{b}</span>
              </li>
            ))}
          </ol>
          <ul className="stagger mt-6 flex flex-wrap gap-2">
            {scent.map((p, i) => (
              <li key={p.id} style={{ "--i": i + 3 } as React.CSSProperties}>
                <Link href={`/plants/${p.id}`} className="glass flex items-center gap-2 !rounded-full py-1 pl-1 pr-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- превью растения */}
                  <img src={photoOf(p.id)} alt="" loading="lazy" className="hex size-9 object-cover" />
                  <span className="text-[15px] font-semibold">{p.name}</span>
                  <span className="text-sm text-white/60">{monthsText(p.bloom)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-[52ch] text-sm text-white/60">Только живые растения: никаких приманок и химии. Запах держится, пока клумба цветёт.</p>
        </Slide>

        {/* Эффект */}
        <Slide id="effekt" n={n("effekt")} total={T} label="Эффект">
          <h2 className="slide-title mt-5 max-w-[16ch]">После посадок — <em>корм до октября</em></h2>
          <p className="mt-5 max-w-[50ch] text-lg leading-relaxed text-white/80">
            Доля улиц центра, откуда пчела долетает до корма в самый голодный месяц: сейчас и после {recs.length} посадок, которые предлагает ИИ.
          </p>
          <p className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-2 font-display tabular">
            <span className="flex flex-col">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/55">сейчас</span>{" "}
              <span className="text-6xl font-semibold text-white/60 sm:text-7xl">{s.reachBefore} %</span>
            </span>{" "}
            <span aria-hidden className="pb-3 text-4xl text-white/50">→</span>{" "}
            <span className="flex flex-col">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-honey">после посадок</span>{" "}
              <CountUp to={s.reachAfter} suffix=" %" className="text-7xl font-semibold text-honey sm:text-8xl" />
            </span>
          </p>
          <div className="mt-8"><Link href="/map" className="btn-honey"><IconMap size={20} />Посадить в симуляторе</Link></div>
        </Slide>

        {/* Баллы */}
        <Slide id="bally" n={n("bally")} total={T} label="Баллы">
          <h2 className="slide-title-sm mt-5 max-w-[18ch]">Помогаете карте — <em>получаете баллы</em></h2>
          <div className="mt-7 grid max-w-[60rem] gap-8 lg:grid-cols-2">
            <div>
              <h3 className="font-mono text-[12px] font-normal uppercase tracking-[0.18em] text-white/60">Как заработать</h3>
              <ul className="stagger glass mt-3 divide-y divide-white/10 px-5">
                {RULES_TEXT.map(([v, t], i) => (
                  <li key={t} className="flex items-baseline gap-4 py-2.5" style={{ "--i": i } as React.CSSProperties}>
                    <b className="w-20 shrink-0 whitespace-nowrap font-display text-2xl font-semibold text-honey tabular">{v}</b>{" "}
                    <span className="text-white/85">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-mono text-[12px] font-normal uppercase tracking-[0.18em] text-white/60">На что потратить</h3>
              <ul className="stagger glass mt-3 divide-y divide-white/10 px-5">
                {SHOP.map((it, i) => (
                  <li key={it.id} className="flex items-baseline justify-between gap-4 py-2.5" style={{ "--i": i } as React.CSSProperties}>
                    <span className="text-white/85">{it.n}</span>{" "}
                    <b className="shrink-0 font-mono text-sm font-semibold text-honey tabular">{it.c} баллов</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/scan" className="btn-honey"><IconScan size={20} />Заработать первые баллы</Link>
            <Link href="/me" className="btn-line"><IconCoin size={20} />Мои баллы</Link>
          </div>
        </Slide>

        {/* Ваш двор */}
        <Slide id="vash-dvor" n={n("vash-dvor")} total={T} label="Ваш двор">
          <h2 className="slide-title mt-5 max-w-[14ch]">Снимите свой двор — <em>карта станет точнее</em></h2>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/80">
            Каждое фото — новые деревья на карте. Для акимата собираем отчёт: где и что сажать в первую очередь.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/scan" className="btn-honey"><IconScan size={20} />Отправить фото двора</Link>
            <Link href="/report" className="btn-line"><IconDoc size={20} />Отчёт для акимата</Link>
          </div>
        </Slide>
      </Slides>
    </>
  );
}
