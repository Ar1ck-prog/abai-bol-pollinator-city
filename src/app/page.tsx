import Link from "next/link";
import type React from "react";
import { CountUp } from "@/components/home/CountUp";
import { SiteIntro } from "@/components/home/SiteIntro";
import { MapWarmup } from "@/components/map/MapWarmup";
import { Slide, Slides, type SlideMeta } from "@/components/home/Slides";
import { IconArrow, IconCoin, IconDoc, IconMap, IconScan } from "@/components/icons";
import { getDistrict, getSummary } from "@/lib/data.server";
import { RULES_TEXT } from "@/lib/points";
import { SHOP } from "@/lib/shop";
import { MONTH_FULL, monthsInText, monthsText, photoOf, PLANTS } from "@/lib/species";

const INTRO_SEEN = `try{if(sessionStorage.getItem("pc-intro")==="1")document.documentElement.dataset.introSeen="1"}catch(e){}`;

const LETTERS = ["Я", "Ф", "М", "А", "М", "И", "И", "А", "С", "О", "Н", "Д"];

// у каждой главы свой фон: видео — public/video/web/<имя>.mp4, фото — с медленным приближением
const SLIDES: SlideMeta[] = [
  { id: "gorod", label: "Город", bg: { video: "hero-bumblebee" } },
  { id: "problema", label: "Проблема", bg: { img: "/media/img/scan-6.webp" } },
  { id: "kalendar", label: "Календарь", bg: { img: "/media/img/season-winter-2.webp" } },
  { id: "kak", label: "Как работает", bg: { video: "aerial-city" } },
  { id: "sazhat", label: "Что сажать", bg: { video: "bumblebee-hyssop" } },
  { id: "aromat", label: "Ароматные маршруты", bg: { video: "aerial-beds" } },
  { id: "effekt", label: "Эффект", bg: { video: "bumblebee-slowmo" } },
  { id: "bally", label: "Баллы", bg: { video: "bumblebee-pink" } },
  { id: "vash-dvor", label: "Ваш двор", bg: { video: "bee-phacelia" } },
];

// ароматные медоносы из каталога: пахнут сильно и цветут во второй половине лета
const SCENT = ["chabrec", "shalfey", "issop"] as const;

const vars = (v: Record<string, number>) => v as React.CSSProperties;

export default function Home() {
  const s = getSummary();
  const { recs } = getDistrict();
  const T = SLIDES.length;
  const n = (id: string) => SLIDES.findIndex((x) => x.id === id) + 1;
  const gaps: readonly number[] = s.gapMonths;
  // цветение по месяцам: массив может быть с индексом-месяцем (13 эл.) или с 0 = январь
  const bloomAt = (m: number) => (s.bloomByMonth.length > 12 ? s.bloomByMonth[m] : s.bloomByMonth[m - 1]) ?? 0;
  const max = Math.max(1, ...Array.from({ length: 12 }, (_, i) => bloomAt(i + 1)));
  const peak = Array.from({ length: 12 }, (_, i) => i + 1).reduce((a, m) => (bloomAt(m) > bloomAt(a) ? m : a), 1);
  // что сажать: растения, которые цветут в голодные месяцы, самые полезные первыми
  const picks = PLANTS.filter((p) => p.bloom.some((m) => gaps.includes(m)))
    .sort((a, b) => b.value - a.value).slice(0, 4);
  const scent = PLANTS.filter((p) => (SCENT as readonly string[]).includes(p.id));

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN }} />
      <MapWarmup />
      <SiteIntro />

      <Slides items={SLIDES}>
        {/* Город */}
        <Slide id="gorod" n={n("gorod")} total={T} label="Город">
          <h1 className="slide-title mt-5 max-w-[14ch]">Город цветёт. <em>Пчёлам нечего есть.</em></h1>
          <p className="lead mt-5 max-w-[44ch]">
            В центре Алматы тысячи деревьев, но {monthsInText(s.gapMonths)} подтверждённого корма для пчёл здесь нет. Мы находим голодные улицы и подсказываем, что посадить.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/map" className="btn-honey"><IconMap size={20} />Открыть карту</Link>
            <Link href="/scan" className="btn-line"><IconScan size={20} />Проверить фото улицы</Link>
          </div>
        </Slide>

        {/* Проблема */}
        <Slide id="problema" n={n("problema")} total={T} label="Проблема">
          <h2 className="slide-title mt-5 max-w-[16ch]">Зелено — <em>но не для пчёл</em></h2>
          <p className="lead mt-5 max-w-[46ch]">
            Тополя, карагачи и хвойные дают тень, но не дают нектара. Липы и акации отцветают к августу.
          </p>
          <dl className="stagger mt-8 grid max-w-[48rem] grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass flex flex-col-reverse gap-1 p-5" style={vars({ "--i": 0 })}><dt className="text-sm text-white/70">деревьев на карте центра</dt>{" "}
              <dd className="m-0 font-display text-5xl font-semibold tabular"><CountUp to={s.trees} /></dd></div>
            <div className="glass flex flex-col-reverse gap-1 p-5" style={vars({ "--i": 1 })}><dt className="text-sm text-white/70">кормят пчёл — из {s.identified} деревьев с подтверждённым видом</dt>{" "}
              <dd className="m-0 font-display text-5xl font-semibold text-honey tabular"><CountUp to={s.usefulShare} suffix=" %" /></dd></div>
            <div className="glass flex flex-col-reverse gap-1 p-5" style={vars({ "--i": 2 })}><dt className="text-sm text-white/70">месяцы без корма</dt>{" "}
              <dd className="m-0 font-display text-4xl font-semibold italic text-honey">{monthsText(s.gapMonths)}</dd></div>
          </dl>
          <p className="mt-4 max-w-[48rem] text-sm text-white/65">
            Положения деревьев — OpenStreetMap. Вид подтверждён наблюдениями (GBIF) только у {s.identified} из {s.trees.toLocaleString("ru-RU")}: остальные ждут фото жителей, в расчёт корма они пока не входят.
          </p>
        </Slide>

        {/* Календарь голода */}
        <Slide id="kalendar" n={n("kalendar")} total={T} label="Календарь">
          <h2 className="slide-title-sm mt-5 max-w-[16ch]">Год пчелы <em>с дырой посередине осени</em></h2>
          <p className="lead mt-4 max-w-[46ch]">
            Сколько полезных деревьев цветёт в каждом месяце — по деревьям с подтверждённым видом. Заштрихованы месяцы без корма.
          </p>
          <figure className="glass mt-8 max-w-[42rem] p-5 sm:p-6">
            {/* график только для глаз; те же данные словами — в списке для скринридеров и поисковиков */}
            <div aria-hidden className="flex h-[min(14rem,24vh)] items-end gap-1.5 border-b border-white/30 pt-7 sm:gap-2">
              {LETTERS.map((_, i) => {
                const m = i + 1, v = bloomAt(m), gap = gaps.includes(m);
                const h = gap ? 18 : Math.max(2, (v / max) * 100);
                return (
                  <div key={m} className="relative flex h-full flex-1 items-end">
                    {m === peak && (
                      <span className="absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-honey px-2.5 py-0.5 text-[12px] font-semibold text-[#1a1205] shadow-lg sm:text-[13px]"
                        style={{ bottom: `calc(${h}% + 8px)` }}>
                        {MONTH_FULL[m]}, максимум
                      </span>
                    )}
                    <span className={`cal-bar block w-full rounded-t-sm ${gap ? "hatch-honey" : "bg-honey"}`}
                      style={{ height: `${h}%`, opacity: gap || v ? 1 : 0.25, "--m": i } as React.CSSProperties} />
                  </div>
                );
              })}
            </div>
            <div aria-hidden className="mt-2.5 flex gap-1.5 font-mono text-[15px] font-semibold text-white/85 sm:gap-2 sm:text-[17px]">
              {LETTERS.map((l, i) => <span key={i} data-l={l} className={`cal-l flex-1 text-center ${gaps.includes(i + 1) ? "text-honey" : ""}`} />)}
            </div>
            <ul className="sr-only">
              {MONTH_FULL.slice(1).map((name, i) => (
                <li key={name}>{name}: {gaps.includes(i + 1) ? "корма нет" : `цветут ${bloomAt(i + 1)} полезных деревьев`}</li>
              ))}
            </ul>
            <figcaption className="mt-4 text-[15px] text-white/80"><span aria-hidden className="text-honey">▨ </span>Голод: <b className="text-honey">{monthsText(s.gapMonths)}</b>. Больше всего корма — {MONTH_FULL[peak]}.</figcaption>
          </figure>
        </Slide>

        {/* Как работает: главный экспонат — фото с разметкой ИИ */}
        <Slide id="kak" n={n("kak")} total={T} label="Как работает">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
            <div>
              <h2 className="slide-title-sm mt-5 max-w-[14ch]">Смотрим на город <em>глазами пчелы</em></h2>
              <ol className="steps stagger mt-6 grid gap-3.5">
                {[
                  ["Фото улиц", "панорамы и снимки жителей"],
                  ["Снимки сверху", "где зелень, а где асфальт"],
                  ["ИИ узнаёт деревья", "вид, цветение, польза для пчёл"],
                  ["Карта голода", "где и когда пчёлам нечего есть"],
                ].map(([a, b], i) => (
                  <li key={a} className="flex gap-4" style={vars({ "--i": i })}>
                    <span aria-hidden className="step-n w-6 font-display text-3xl italic text-honey tabular" />
                    <span><b className="block text-lg font-semibold">{a}</b>{" "}<span className="text-white/75">{b}</span></span>
                  </li>
                ))}
              </ol>
            </div>
            <figure className="relative m-0 w-full max-w-[44rem] justify-self-center overflow-hidden rounded-[22px] border border-honey/50 shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- кадр с разметкой в долях */}
              <img src="/media/img/scan-1.webp" alt="Улица Досмухамедова, 46: сирень у дома и табличка с адресом" loading="lazy" className="block aspect-[4/3] max-h-[66vh] w-full object-cover" />
              {[
                { x: 0.14, y: 0.3, w: 0.48, h: 0.62, t: "сирень · корм в мае" },
                { x: 0.64, y: 0.08, w: 0.33, h: 0.24, t: "адрес прочитан" },
              ].map((b) => (
                <span key={b.t} className="absolute rounded-[3px] border-2 border-honey" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}>
                  <span className="absolute -top-px left-[-2px] -translate-y-full whitespace-nowrap rounded-t-[3px] bg-honey px-2 font-mono text-[12px] font-semibold leading-6 text-[#1a1205]">ИИ: {b.t}</span>
                </span>
              ))}
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-5 pb-4 pt-10 text-[15px] text-white/90">Фото команды, Алматы. Рамки — разметка ИИ.</figcaption>
            </figure>
          </div>
        </Slide>

        {/* Что сажать: крупные карточки в сотах и полоска цветения */}
        <Slide id="sazhat" n={n("sazhat")} total={T} label="Что сажать">
          <h2 className="slide-title-sm mt-5 max-w-[16ch]">Посадить то, что <em>цветёт, когда пусто</em></h2>
          <p className="lead mt-4 max-w-[46ch]">
            ИИ подбирает медоносы под каждую голодную улицу. Эти закрывают {monthsText(s.gapMonths)}:
          </p>
          <ul className="stagger mt-7 grid max-w-[56rem] gap-3 sm:grid-cols-2">
            {picks.map((p, i) => (
              <li key={p.id} style={vars({ "--i": i })}>
                <Link href={`/plants/${p.id}`} className="glass flex items-center gap-5 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- превью растения */}
                  <img src={photoOf(p.id)} alt="" loading="lazy" className="hex size-24 shrink-0 object-cover sm:size-28" />
                  <span className="min-w-0 flex-1">
                    <b className="block font-display text-2xl font-semibold">{p.name}</b>
                    <span className="mt-0.5 block text-[15px] text-white/80">цветёт: {monthsText(p.bloom)}</span>
                    {/* полоска года: янтарным — цветение, в рамке — голодные месяцы */}
                    <span aria-hidden className="mt-2.5 flex gap-[3px]">
                      {LETTERS.map((l, k) => {
                        const m = k + 1, on = (p.bloom as readonly number[]).includes(m), gap = gaps.includes(m);
                        return (
                          <span key={k} className="flex flex-1 flex-col items-center gap-1">
                            <span className={`block h-2 w-full rounded-full ${on ? (gap ? "bg-honey shadow-[0_0_10px_rgba(242,182,50,.8)]" : "bg-honey/75") : "bg-white/15"} ${gap ? "outline outline-1 outline-offset-1 outline-honey/70" : ""}`} />
                            <span className={`font-mono text-[10px] leading-none ${gap ? "text-honey" : "text-white/50"}`}>{l}</span>
                          </span>
                        );
                      })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6"><Link href="/plants" className="btn-line">Все растения <IconArrow size={18} /></Link></div>
        </Slide>

        {/* Ароматные маршруты: 3 шага на схеме, подробности спрятаны */}
        <Slide id="aromat" n={n("aromat")} total={T} label="Ароматные маршруты">
          <h2 className="slide-title-sm mt-5 max-w-[17ch]">Запах — это <em>дорога для пчелы</em></h2>
          <p className="lead mt-4 max-w-[44ch]">Цепочка пахучих клумб ведёт пчёл из парка на голодную улицу.</p>

          <figure className="glass route mt-7 max-w-[52rem] px-5 pb-5 pt-6 sm:px-7">
            <figcaption className="sr-only">Схема маршрута: парк, клумбы каждые 150–200 метров, голодная улица</figcaption>
            <div className="relative" aria-hidden>
              {/* линия маршрута и пчела, которая по ней летит */}
              <div className="absolute inset-x-[6%] top-[17px] h-[3px] rounded-full bg-[repeating-linear-gradient(90deg,#f2b632_0_10px,transparent_10px_18px)] opacity-80 sm:top-[23px]" />
              <span className="route-bee absolute top-[9px] size-[18px] sm:top-[15px] rounded-full bg-honey shadow-[0_0_18px_6px_rgba(242,182,50,.55)]" />
              <ol className="relative flex justify-between">
                {[
                  { t: "Парк", k: "park" },
                  { t: "", k: "b1" },
                  { t: "", k: "b2" },
                  { t: "", k: "b3" },
                  { t: "Улица", k: "street" },
                ].map((p, i) => (
                  <li key={p.k} className="flex w-[12%] flex-col items-center">
                    <span className={`hex grid size-9 place-items-center sm:size-12 ${i === 0 ? "bg-[#3f7a4f]" : i === 4 ? "bg-white/25" : "bg-honey"}`}>
                      {i > 0 && i < 4 && <span className="size-2 rounded-full bg-[#1a1205]" />}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <ol className="steps mt-4 grid grid-cols-3 gap-3 text-center sm:gap-5">
              {[
                ["Парк", "отсюда летят пчёлы"],
                ["Клумба каждые 150–200 м", "пахнет — значит, есть корм"],
                ["Голодная улица", "новые посадки медоносов"],
              ].map(([a, b]) => (
                <li key={a}>
                  <span aria-hidden className="step-k font-mono text-[11px] uppercase tracking-[0.16em] text-honey" />
                  <b className="mt-1 block font-display text-lg font-semibold leading-tight sm:text-xl">{a}</b>{" "}
                  <span className="mt-1 block text-sm text-white/75">{b}</span>
                </li>
              ))}
            </ol>
          </figure>

          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-white/85">
            <span className="font-semibold">Сажаем:</span>
            {scent.map((p) => (
              <Link key={p.id} href={`/plants/${p.id}`} className="inline-flex items-center gap-2 underline decoration-honey/50 underline-offset-4 hover:decoration-honey">
                {/* eslint-disable-next-line @next/next/no-img-element -- превью растения */}
                <img src={photoOf(p.id)} alt="" loading="lazy" className="hex size-7 object-cover" />{p.name}
              </Link>
            ))}
            <span className="text-white/60">— цветут {monthsText([...new Set(scent.flatMap((p) => p.bloom))])}</span>
          </p>

          <details className="more mt-4 max-w-[52rem]">
            <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-honey">Подробнее</summary>
            <div className="glass mt-2 grid gap-3 p-5 text-[15px] leading-relaxed text-white/85">
              <p>Пчела ищет корм по запаху и летает недалеко. Клумба с сильно пахнущими медоносами — ориентир: долетела до одной, учуяла следующую. Так цепочка выводит пчёл туда, где корма раньше не было.</p>
              <p><b className="text-honey">Ароматные маячки на деревьях.</b> Вдоль маршрута на деревья можно повесить небольшие маячки с запахом медоносов. Но только рядом с уже цветущей клумбой: запах без корма — ловушка, пчела тратит силы впустую. Маячки снимаем, когда клумба отцветает.</p>
              <p className="text-white/65">Чего не делаем: не вешаем приманки роя (масло лемонграсса, феромоны) — в городе они приводят рои к домам. Пользу маячков проверяем по фото жителей: стало ли пчёл на клумбах больше.</p>
            </div>
          </details>
        </Slide>

        {/* Эффект: одна огромная цифра по центру */}
        <Slide id="effekt" n={n("effekt")} total={T} label="Эффект">
          <div className="mx-auto flex max-w-[56rem] flex-col items-center text-center">
            <h2 className="slide-title-sm mt-4 max-w-[18ch]">После посадок — <em>корм до октября</em></h2>            <p className="mt-6 font-mono text-[12px] uppercase tracking-[0.2em] text-honey">улиц с кормом после посадок</p>
            <CountUp to={s.reachAfter} suffix="%" className="big-num font-display font-semibold leading-[0.85] text-honey tabular" />
            <p className="lead mt-6 max-w-[40ch]">
              Сейчас <b className="text-white">{s.reachBefore} %</b>. Доля улиц центра, откуда пчела долетает до подтверждённого корма в самый голодный месяц, — после {recs.length} посадок, которые предлагает ИИ.
            </p>
            <div className="mt-7"><Link href="/map" className="btn-honey"><IconMap size={20} />Посадить в симуляторе</Link></div>
          </div>
        </Slide>

        {/* Баллы */}
        <Slide id="bally" n={n("bally")} total={T} label="Баллы">
          <h2 className="slide-title-sm mt-5 max-w-[18ch]">Помогаете карте — <em>получаете баллы</em></h2>
          <div className="mt-7 grid max-w-[60rem] gap-8 lg:grid-cols-2">
            <div>
              <h3 className="font-mono text-[12px] font-normal uppercase tracking-[0.18em] text-white/70">Как заработать</h3>
              <ul className="stagger glass mt-3 divide-y divide-white/10 px-5">
                {RULES_TEXT.map(([v, t], i) => (
                  <li key={t} className="flex items-baseline gap-4 py-2.5" style={vars({ "--i": i })}>
                    <b className="w-20 shrink-0 whitespace-nowrap font-display text-2xl font-semibold text-honey tabular">{v}</b>{" "}
                    <span className="text-white/90">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-mono text-[12px] font-normal uppercase tracking-[0.18em] text-white/70">На что потратить · планируем</h3>
              <ul className="stagger glass mt-3 divide-y divide-white/10 px-5">
                {SHOP.map((it, i) => (
                  <li key={it.id} className="flex items-baseline justify-between gap-4 py-2.5" style={vars({ "--i": i })}>
                    <span className="text-white/90">{it.n}</span>{" "}
                    <b className="shrink-0 font-mono text-sm font-semibold text-honey tabular">{it.c} баллов</b>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-white/60">Партнёров пока нет: договоримся с ними после пилота с акиматом. В демо баллы считаются по-настоящему.</p>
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
          <p className="lead mt-5 max-w-[44ch]">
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
