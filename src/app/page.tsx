import Link from "next/link";
import { HeroShader } from "@/components/home/HeroShader";
import { HomeMap, type HomePoint } from "@/components/home/HomeMap";
import { MapWarmup } from "@/components/map/MapWarmup";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getDistrict, getSummary } from "@/lib/data.server";
import { toLL } from "@/lib/model";
import { scentRoute } from "@/lib/plan";
import { MONTH_FULL, MONTH_IN, MONTH_SHORT, PLANTS } from "@/lib/species";
import { IconCheck, IconFlower, IconMap, IconScan } from "@/components/icons";
import "./home.css";

// Главная (стиль 2026): заголовок по центру и окно отчёта, год пчелы по месяцам, живая карта,
// как считается карта, скан, что посадить, вопросы. Все числа — из данных района.

// иконка маршрута: две точки и тропа между ними
const IconBeeRoute = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden>
    <circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="6" r="2.5" /><path d="M7 16.5c3-1 2-6 5-7s4 1 5-1.5" strokeDasharray="2 3" />
  </svg>
);

// «с августа»: родительный падеж названия месяца
const fromMonth = (m: number) => MONTH_FULL[m].replace(/[ьй]$/, "я").replace(/([^яь])$/, "$1а");

const Arrow = () => (
  <svg className="hb-arrow" viewBox="0 0 12 12" aria-hidden><path d="M1 6h8M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

const FORM: Record<string, string> = { tree: "дерево", bed: "клумба", lawn: "газон" };
// что цветёт в центре до пробела (подтверждённые виды деревьев), для окна отчёта
const NOW = [["Абрикос, урюк", 3, 4], ["Яблоня", 4, 5], ["Акация", 5, 6], ["Липа", 6, 7]] as const;

export default function Home() {
  const s = getSummary();
  // вся Алматы: сетка 200 м (scripts/build-city.mjs)
  const city = (JSON.parse(readFileSync(path.join(process.cwd(), "public", "data", "city.json"), "utf8")) as { summary: { areaKm2: number; trees: number; greenCells: number; verified: number; fedByMonth: number[] } }).summary;
  const n = (x: number) => x.toLocaleString("ru-RU");
  const d = getDistrict();
  const raw = s.bloomByMonth as number[];
  const bloom = Array.from({ length: 12 }, (_, i) => (raw.length > 12 ? raw[i + 1] : raw[i]) ?? 0);
  const gaps = [...s.gapMonths] as number[];
  const gapA = Math.min(...gaps), gapB = Math.max(...gaps);
  const isGap = (m: number) => gaps.includes(m);

  // маршрут: точки в порядке обхода, длины отрезков, маячки-мостики
  const route = scentRoute(d.recs);
  const byIndex = new Map(d.recs.map((r) => [r.index, r]));
  const ll = (x: number, y: number) => toLL(d.meta, x, y);
  const points: HomePoint[] = route.order.map((i, k) => {
    const r = byIndex.get(i)!;
    return { n: i, name: r.place, ll: ll(r.x, r.y), next: route.legs[k]?.len ?? null };
  });
  const bridges = route.legs.flatMap((l) => l.bridges.map(([x, y]) => ll(x, y)));
  const km = (route.length / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 });

  // что посадить: медоносы, которые цветут в голодные месяцы, самые полезные первыми
  const picks = PLANTS.filter((p) => p.bloom.some(isGap)).sort((a, b) => b.value - a.value).slice(0, 8)
    .sort((a, b) => Math.min(...a.bloom) - Math.min(...b.bloom));
  const maxBloom = Math.max(1, ...bloom);
  const pos = (a: number, b: number) => ({ left: `${((a - 1) / 12) * 100}%`, width: `${((b - a + 1) / 12) * 100}%` });

  return (
    <div className="hb">
      <MapWarmup />

      {/* 1. Первый экран: заголовок по центру, окно отчёта над видео */}
      <section className="hb-hero" aria-labelledby="hero-h">
        <HeroShader />
        <div className="hb-wrap hb-hero__in">
          <p className="hb-pill"><span>Abai Bol 2026</span><span>кейс Pollinator City</span></p>
          <h1 id="hero-h">Карта голодных для пчёл улиц Алматы</h1>
          <p className="hb-hero__lead">Мы посчитали всю Алматы: {n(city.areaKm2)} км², {n(city.trees)} деревьев, {n(city.greenCells)} зелёных клеток. В сентябре и октябре подтверждённого корма для пчёл нет ни в одной из них. Показываем, где пчёлам нечего есть и что там посадить.</p>
          <div className="hb-btns">
            <Link href="/map" className="hb-btn hb-btn--honey">Открыть карту<Arrow /></Link>
            <Link href="/report" className="hb-btn hb-btn--ghost">Скачать план<Arrow /></Link>
          </div>
          <div className="hb-stage"><div className="hb-window">
            <video autoPlay muted loop playsInline preload="metadata" poster="/video/web/posters/bee-phacelia.jpg" aria-hidden>
              <source media="(max-width: 639px)" src="/video/web/bee-phacelia-m.mp4" type="video/mp4" />
              <source src="/video/web/bee-phacelia.mp4" type="video/mp4" />
            </video>
            <div className="hb-rep" role="img" aria-label={`Отчёт: медоносы центра Алматы цветут с марта по июль, с ${MONTH_SHORT[gapA]} по ${MONTH_SHORT[gapB]} цветущих нет`}>
              <div className="hb-rep__bar"><i /><i /><i /><b>Центр Алматы</b><span className="hb-hide-s">· цветение медоносов</span><span className="sp" /><span className="hb-chip">{gaps.length} голодных месяца</span></div>
              <div className="hb-rep__body">
                <div className="hb-gt">
                  <div className="hb-gt__row hb-gt__row--h">
                    <span className="hb-gt__n" />
                    <span className="hb-gt__ms">{MONTH_SHORT.slice(1).map((m, i) => <span key={i} className={isGap(i + 1) ? "is-gap" : undefined}>{m[0]}</span>)}</span>
                  </div>
                  {NOW.map(([n, a, b]) => (
                    <div key={n} className="hb-gt__row">
                      <span className="hb-gt__n">{n}</span>
                      <span className="hb-gt__track"><span className="hb-gt__gap" style={pos(gapA, gapB)} /><i style={pos(a, b)} /></span>
                    </div>
                  ))}
                </div>
                <div className="hb-rep__foot"><span>Подтверждённые виды, по месяцам</span><b>{MONTH_SHORT[gapA]} – {MONTH_SHORT[gapB]}: 0 видов</b></div>
              </div>
            </div>
          </div></div>
        </div>
      </section>

      {/* 1б. Решение в 4 шагах: то же, что в питче (issue #10). Каждый шаг ведёт туда, где его видно */}
      <section className="hb-steps-sec" aria-labelledby="steps-h">
        <div className="hb-wrap">
          <h2 id="steps-h" className="hb-steps-h">Как работает решение</h2>
          <ol className="hb-steps">
            <li>
              <Link href="/map" className="hb-step">
                <span className="hb-step__i" aria-hidden><IconMap size={22} /></span>
                <span className="hb-step__n">1</span>
                <b>Находим голодные улицы</b>
                <span>где с {fromMonth(gapA)} по {MONTH_FULL[gapB]} пчёлам нечего есть</span>
              </Link>
            </li>
            <li>
              <Link href="/map?zone=1" className="hb-step">
                <span className="hb-step__i" aria-hidden><IconFlower size={22} /></span>
                <span className="hb-step__n">2</span>
                <b>Говорим, что сажать</b>
                <span>какие медоносы, сколько штук и м² для каждой из {points.length} точек</span>
              </Link>
            </li>
            <li>
              <Link href="/map" className="hb-step">
                <span className="hb-step__i" aria-hidden><IconBeeRoute /></span>
                <span className="hb-step__n">3</span>
                <b>Прокладываем ароматный маршрут</b>
                <span>{km} км от точки к точке: пчела летит на запах цветов, шаг не больше 300 м</span>
              </Link>
            </li>
            <li>
              <Link href="/scan" className="hb-step">
                <span className="hb-step__i" aria-hidden><IconScan size={22} /></span>
                <span className="hb-step__n">4</span>
                <b>Жители получают баллы</b>
                <span>за фото деревьев: ИИ определяет вид и уточняет карту</span>
              </Link>
            </li>
          </ol>
          <p className="hb-steps-res">
            <IconCheck size={18} aria-hidden />
            <span>Итог: в {MONTH_IN[s.hungryMonth]} пчела находит корм из <b>{s.reachBefore} %</b> зелёных клеток района, после посадок — из <b>{s.reachAfter} %</b>. Для акимата это <Link className="hb-link" href="/report">готовый план посадок</Link>.</span>
          </p>
        </div>
      </section>

      {/* 2. Год пчелы: фото центра, 12 месяцев, пустые горят */}
      <section className="hb-sec hb-gap" id="gap" aria-labelledby="gap-h">
        {/* eslint-disable-next-line @next/next/no-img-element -- фон секции */}
        <img className="hb-gap__bg" src="/media/img/season-hunger.webp" alt="" aria-hidden loading="lazy" />
        <div className="hb-wrap hb-gap__in">
          <h2 id="gap-h">Три месяца в году пчёлам в Алматы нечего есть</h2>
          <p className="hb-gap__sub">Урюк, яблоня, акация и липа отцветают к июлю. По всему городу в августе корм есть только в {n(city.fedByMonth[7])} из {n(city.greenCells)} зелёных клеток, в сентябре и октябре — ни в одной.</p>
          <p className="hb-yr-h"><span>Сколько видов медоносов цветёт в центре</span><span className="hb-yr-h__g">{MONTH_SHORT[gapA]} – {MONTH_SHORT[gapB]}: 0</span></p>
          <ol className="hb-yr">
            {bloom.map((v, i) => (
              <li key={i} className={v ? "is-on" : isGap(i + 1) ? "is-gap" : "is-off"}><b>{v}</b><span>{MONTH_SHORT[i + 1]}</span></li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Живая карта */}
      <section className="hb-sec" id="app" aria-labelledby="app-h">
        <div className="hb-wrap">
          <div className="hb-head">
            <h2 id="app-h">Ароматный маршрут: {points.length} точек на живой карте</h2>
            <p>Выберите месяц и точку. Маршрут в {km} км соединяет {points.length} клумб, а {route.bridgesNeeded} маячков-мостиков между ними держат шаг для пчелы не больше 300 метров. <Link className="hb-link" href="/map">Полная карта →</Link> <Link className="hb-link" href="/city">Вся Алматы →</Link></p>
          </div>
          <HomeMap points={points} bridges={bridges} bloom={bloom} gaps={gaps} lengthKm={km} />
        </div>
      </section>

      {/* 4. Как считается карта */}
      <section className="hb-sec hb-surface" id="how" aria-labelledby="how-h">
        <div className="hb-wrap">
          <h2 id="how-h">Как считается карта. <span className="hb-muted">Четыре шага от дерева до клумбы.</span></h2>
          <div className="hb-cards">
            <article className="hb-card">
              <h3>Наносим деревья</h3>
              <p>Положение каждого дерева Алматы берём из OpenStreetMap: все восемь районов, {n(city.areaKm2)} км². Вид засчитываем только по подтверждённым наблюдениям GBIF и фото жителей.</p>
              <div className="hb-panel"><span className="hb-big">{n(city.trees)}<small>деревьев по всей Алматы</small></span></div>
            </article>
            <article className="hb-card">
              <h3>Ищем пробел в цветении</h3>
              <p>Складываем месяцы цветения всех подтверждённых видов. С августа по октябрь столбики пустые.</p>
              <div className="hb-panel">
                <div className="hb-mon-w">
                  <div className="hb-mon">{bloom.map((v, i) => <i key={i} className={v ? undefined : "z"} style={{ height: `${v ? (v / maxBloom) * 100 : 3}%` }} />)}</div>
                  <div className="hb-mon__l"><span>янв</span><span>апр</span><span>июл</span><span>окт</span></div>
                </div>
              </div>
            </article>
            <article className="hb-card">
              <h3>Прокладываем маршрут</h3>
              <p>Пчела летает за кормом на 300 метров. Где точки стоят дальше, ставим маячок-мостик: клумбу чабреца или иссопа на 2–3 м².</p>
              <div className="hb-panel"><span className="hb-big">{route.bridgesNeeded}<small>маячков на {km} км</small></span></div>
            </article>
            <article className="hb-card">
              <h3>Подбираем растения</h3>
              <p>Для каждой точки берём медоносы, которые цветут именно в голодные месяцы.</p>
              <div className="hb-panel">
                <div className="hb-bar2">
                  <div className="hb-bar2__t"><i style={{ width: `${s.usefulShare}%` }} /></div>
                  <p><b>{s.usefulShare} %</b> деревьев с известным видом полезны пчёлам</p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. Скан */}
      <section className="hb-sec hb-surface" id="scan" aria-labelledby="scan-h">
        <div className="hb-wrap hb-split">
          <div>
            <h2 id="scan-h">Сфотографируйте дерево у дома</h2>
            <p className="hb-lead">ИИ определит вид по фото, и дерево перестанет быть пустой точкой на карте. Каждое фото жителя уточняет, сколько корма на вашей улице.</p>
            <div className="hb-btns hb-btns--left"><Link href="/scan" className="hb-btn hb-btn--honey">Проверить фото<Arrow /></Link></div>
          </div>
          <figure className="hb-shot">
            {/* eslint-disable-next-line @next/next/no-img-element -- фото команды */}
            <img src="/media/img/street.webp" alt="Сквер в центре Алматы: деревья вдоль дорожки летним вечером" loading="lazy" />
          </figure>
        </div>
      </section>

      {/* 6. Что посадить */}
      <section className="hb-sec" id="plants" aria-labelledby="plants-h">
        <div className="hb-wrap">
          <div className="hb-head">
            <h2 id="plants-h">Что посадить, чтобы закрыть осень</h2>
            <p>Медоносы из нашего каталога, которые цветут в голодные месяцы. Оранжевым отмечены месяцы, когда сейчас не цветёт ничего. <Link className="hb-link" href="/plants">Все растения →</Link></p>
          </div>
          <div className="hb-split hb-split--top">
            <ul className="hb-pl">
              {picks.map((p) => {
                const a = Math.min(...p.bloom), b = Math.max(...p.bloom);
                return (
                  <li key={p.id}>
                    <Link href={`/plants/${p.id}`} className="hb-pl__n"><b>{p.name}</b><span>{FORM[p.kind] ?? p.form}</span></Link>
                    <span className="hb-pl__m" role="img" aria-label={`Цветёт: ${MONTH_SHORT[a]} – ${MONTH_SHORT[b]}`}>
                      <span className="hb-pl__gap" style={pos(gapA, gapB)} />
                      <i style={pos(a, b)} />
                    </span>
                    <span className="hb-pl__r">{MONTH_SHORT[a]}–{MONTH_SHORT[b]}</span>
                  </li>
                );
              })}
            </ul>
            <figure className="hb-shot hb-shot--fill">
              {/* eslint-disable-next-line @next/next/no-img-element -- кадр из нашего видео */}
              <img src="/video/web/posters/bumblebee-hyssop.jpg" alt="Шмель на цветке иссопа" loading="lazy" />
            </figure>
          </div>
        </div>
      </section>

      {/* 7. Вопросы */}
      <section className="hb-sec" id="faq" aria-labelledby="faq-h">
        <div className="hb-wrap hb-split hb-split--top">
          <div>
            <h2 id="faq-h">Вопросы о карте</h2>
            <figure className="hb-shot hb-shot--wide">
              {/* eslint-disable-next-line @next/next/no-img-element -- фото команды */}
              <img src="/media/img/finale.webp" alt="Аллея в Алматы вечером, деревья вдоль дорожки" loading="lazy" />
            </figure>
          </div>
          <div className="hb-faq">
            <div><h3>Откуда данные о деревьях?</h3><p>Положения деревьев из OpenStreetMap, виды из подтверждённых наблюдений GBIF и фото жителей. Дерево без подтверждённого вида в корм не засчитывается.</p></div>
            <div><h3>Почему именно август?</h3><p>Все подтверждённые медоносы центра отцветают к июлю. Пчёлам и шмелям в августе, сентябре и октябре в центре кормиться нечем.</p></div>
            <div><h3>Кому нужна эта карта?</h3><p>Акимату, чтобы сажать там, где корма нет, и жителям, чтобы узнать свою улицу и добавить фото деревьев.</p></div>
            <div><h3>Что в прототипе смоделировано?</h3><p>Точки посадки и маршрут рассчитаны по карте. Сами клумбы ещё не посажены, это план для акимата.</p></div>
            <div><h3>Почему учитываются не все деревья?</h3><p>По всей Алматы вид подтверждён у {n(city.verified)} из {n(city.trees)} деревьев. Без подтверждения дерево не считается ни полезным, ни бесполезным, поэтому корм пока занижен.</p></div>
          </div>
        </div>
      </section>

      {/* 8. Финал */}
      <section className="hb-sec hb-close" aria-labelledby="close-h">
        <div className="hb-wrap">
          <h2 id="close-h">Найдите свою голодную улицу</h2>
          <p className="hb-lead">Откройте карту, выберите август и посмотрите, что цветёт рядом с домом.</p>
          <Link href="/map" className="hb-btn hb-btn--honey hb-btn--xl">Открыть карту<Arrow /></Link>
        </div>
      </section>
    </div>
  );
}
