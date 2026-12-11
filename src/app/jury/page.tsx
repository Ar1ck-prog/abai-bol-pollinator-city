import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Counter } from "@/components/fx/Counter";
import "../home.css";

export const metadata: Metadata = {
  title: "Для жюри: Hungry Bee за одну минуту",
  description: "Проблема, решение в три шага и как проверить сайт самому за две минуты.",
};

const STEPS = [
  {
    n: "1", t: "Найти, где голодно",
    d: "Карта всей Алматы по месяцам. Клетки 200 × 200 м, корм считаем только по деревьям с подтверждённым видом.",
    try: "Откройте карту и переключите месяц с мая на сентябрь.", href: "/map", cta: "Открыть карту",
  },
  {
    n: "2", t: "Подобрать, что посадить",
    d: "Умный подбор сам смотрит, каких месяцев не хватает в этом месте, и выбирает 1–3 растения, начиная с осени. ИИ-советник объясняет выбор простыми словами.",
    try: "Карта → «Симулятор» → «Умный подбор» → нажмите в любое место города.", href: "/map", cta: "Посадить на карте",
  },
  {
    n: "3", t: "Привести пчёл запахом",
    d: "Пчёлы находят цветы по запаху и летают за кормом примерно на 300 м. Мы ставим пахучие клумбы-маячки не дальше 300 м друг от друга — запах ведёт пчелу к новым посадкам. Пахнут сами цветы: чабрец, иссоп, шалфей, липа, акация. Без приманок.",
    try: "Карта → вкладка «Район» → блок «Ароматный маршрут».", href: "/map", cta: "Смотреть маршрут",
  },
];

export default function JuryPage() {
  const c = JSON.parse(readFileSync(path.join(process.cwd(), "public", "data", "city.json"), "utf8")) as { summary: { areaKm2: number; trees: number; greenCells: number } };
  const s = c.summary;
  return (
    <div className="hb">
      <section className="hb-sec" style={{ paddingBottom: 40 }}>
        <div className="hb-wrap">
          <p className="hb-pill"><span>Для жюри</span><span>1 минута</span></p>
          <h1 style={{ fontSize: "clamp(38px, 5.6vw, 60px)", lineHeight: 1.05, maxWidth: "18ch" }}>Алматы зелёная, но с сентября пчёлам нечего есть</h1>
          <p className="hb-lead" style={{ color: "var(--muted)", maxWidth: "60ch" }}>
            Hungry Bee находит голодные места по всему городу, подбирает, что там посадить, и запахом ведёт туда пчёл. Акимат получает готовый план: что, сколько и где.
          </p>
          <div className="hb-btns hb-btns--left">
            <Link href="/map" className="hb-btn hb-btn--honey">Открыть карту</Link>
            <Link href="/report" className="hb-btn hb-btn--ghost">Отчёт для акимата</Link>
          </div>
        </div>
      </section>

      <section className="hb-sec" style={{ paddingTop: 0, paddingBottom: 40 }}>
        <div className="hb-wrap">
          <div className="hb-cards" style={{ marginTop: 0, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <div className="hb-card"><span className="hb-big"><Counter to={s.areaKm2} /><small>км²</small></span><p>весь город на одной карте</p></div>
            <div className="hb-card"><span className="hb-big"><Counter to={s.trees} /></span><p>деревьев учтено</p></div>
            <div className="hb-card"><span className="hb-big">0</span><p>из {s.greenCells.toLocaleString("ru-RU")} зелёных клеток с кормом в сентябре и октябре</p></div>
            <div className="hb-card"><span className="hb-big">70<small>%</small></span><p>клеток центра, откуда пчела в августе долетит до корма после 8 точек. Сейчас — 0 %</p></div>
          </div>
        </div>
      </section>

      <section className="hb-sec" style={{ paddingTop: 0 }}>
        <div className="hb-wrap">
          <h2>Решение в три шага</h2>
          <div className="hb-cards" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {STEPS.map((x) => (
              <div key={x.n} className="hb-card">
                <span className="hb-big" style={{ color: "var(--pollen)" }}>{x.n}</span>
                <h3 style={{ fontSize: 22 }}>{x.t}</h3>
                <p>{x.d}</p>
                <p style={{ color: "var(--muted)", fontSize: 14 }}><b>Проверьте сами:</b> {x.try}</p>
                <Link href={x.href} className="hb-btn hb-btn--ghost" style={{ alignSelf: "flex-start", marginTop: "auto" }}>{x.cta}</Link>
              </div>
            ))}
          </div>

          <div className="hb-faq" style={{ marginTop: 64 }}>
            <details className="hb-xp" open><summary><h3>Чем мы отличаемся</h3></summary><p>Другие показывают карту проблемы. Мы даём решение: подбор растений под каждое место, ароматные маршруты, которые ведут пчёл на голодные улицы, и готовый отчёт для акимата. Жители помогают: фотографируют деревья, ИИ узнаёт вид, за фото — баллы.</p></details>
            <details className="hb-xp"><summary><h3>Почему корма так мало?</h3></summary><p>Мы считаем только деревья с подтверждённым видом и ничего не выдумываем. Поэтому корм занижен, а не завышен. Каждое фото жителя делает карту точнее.</p></details>
            <details className="hb-xp"><summary><h3>Как проверить, что это работает?</h3></summary><p>Пилот на один сезон: весной сажаем первые точки и маячки, в августе и сентябре считаем на них пчёл и шмелей. Пилот — около 2 млн ₸ на 6 месяцев (оценка, не смета).</p></details>
            <details className="hb-xp"><summary><h3>Команда</h3></summary><p>Hungry Bee: Сункар (капитан, сайт: карта и расчёт по городу), Арлан (сайт: решение и детальный план), Самихан и Ален (презентация, питч и демо).</p></details>
          </div>
        </div>
      </section>
    </div>
  );
}
