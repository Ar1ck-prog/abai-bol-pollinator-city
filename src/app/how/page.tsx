import type { Metadata } from "next";
import Link from "next/link";
import { MonthStrip } from "@/components/MonthStrip";
import { Reveal } from "@/components/home/Bits";
import { getDistrict, getSummary } from "@/lib/data.server";
import { BEE_MAX, BEE_REACH, FORAGE_R } from "@/lib/model";
import { RULES_TEXT } from "@/lib/points";
import { MONTH_FULL, TREE_SPECIES, VALUE_LABEL, monthsText } from "@/lib/species";

export const metadata: Metadata = {
  title: "Как работает",
  description: "Источники данных, работа ИИ, расчёт сетки корма, формула рекомендаций и пчелиных коридоров. Что в прототипе реально, а что смоделировано.",
  alternates: { canonical: "/how" },
};

// веса видов по контексту: те же, что в scripts/convert-almaty.mjs
const DIST: [string, [string, number][]][] = [
  ["Отдельные деревья", [["lipa", 12], ["kashtan", 12], ["klen", 14], ["karagach", 14], ["el", 12], ["yablonya", 10], ["abrikos", 8], ["akaciya", 8], ["topol", 10]]],
  ["Аллеи вдоль улиц и арыков", [["karagach", 26], ["topol", 18], ["klen", 14], ["yasen", 10], ["akaciya", 8], ["lipa", 8], ["kashtan", 6], ["bereza", 4], ["sofora", 3], ["abrikos", 3]]],
  ["Зелёные массивы, парки", [["dub", 14], ["el", 14], ["sosna", 8], ["bereza", 10], ["klen", 12], ["yasen", 10], ["lipa", 10], ["kashtan", 6], ["topol", 8], ["yablonya", 4], ["iva", 4]]],
];

const TOC = [
  ["data", "Данные: что реально, что смоделировано"],
  ["ai", "Как работает ИИ"],
  ["grid", "Сетка корма"],
  ["recs", "Формула рекомендаций"],
  ["corridors", "Пчелиные коридоры"],
  ["points", "Баллы жителей"],
  ["limits", "Ограничения"],
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-line py-12 first:border-t-0 first:pt-0">
      <Reveal>
        <h2 id={`${id}-h`} className="text-2xl font-bold sm:text-[2rem] sm:leading-tight">{title}</h2>
        <div className="mt-5 space-y-4">{children}</div>
      </Reveal>
    </section>
  );
}

const Formula = ({ children }: { children: React.ReactNode }) => (
  <pre className="overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-sm leading-relaxed"><code>{children}</code></pre>
);

export default function HowPage() {
  const s = getSummary();
  const d = getDistrict();
  const { meta } = d;
  return (
    <div className="wrap-page pb-8 pt-8 sm:pt-12">
      <header className="max-w-[64ch]">
        <p className="eyebrow">Как работает</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-4xl">Откуда цифры на карте и как мы их считаем</h1>
        <p className="mt-3 text-lg text-muted">Здесь всё по-честному: какие данные настоящие, какие смоделированы для прототипа, какие формулы стоят за каждым цветом на карте. Код расчёта один для карты, симулятора и отчёта.</p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Содержание" className="h-fit lg:sticky lg:top-24">
          <ol className="space-y-1 text-sm">
            {TOC.map(([id, t], i) => (
              <li key={id}><a href={`#${id}`} className="flex gap-2 rounded-md py-1.5 text-muted hover:text-ink"><span className="font-mono text-xs leading-5 text-pollen-ink">{i + 1}</span>{t}</a></li>
            ))}
          </ol>
        </nav>

        <div className="max-w-[72ch]">
          <Section id="data" title="Данные: что реально, что смоделировано">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Источники данных прототипа</caption>
                <thead><tr className="text-left text-xs text-muted"><th scope="col" className="border-b border-line py-2 pr-3">Слой</th><th scope="col" className="border-b border-line py-2 pr-3">Источник</th><th scope="col" className="border-b border-line py-2">Статус</th></tr></thead>
                <tbody>
                  {[
                    ["Улицы, здания, парки, реки, положения деревьев", `OpenStreetMap (ODbL), центр Алматы ${(meta.sizeM[0] / 1000).toFixed(1)} × ${(meta.sizeM[1] / 1000).toFixed(1)} км, ${s.trees.toLocaleString("ru-RU")} деревьев`, "реальные"],
                    ["Подложка карты", "OpenFreeMap, стили liberty и dark", "реальные"],
                    ["Вид каждого дерева", "Случайный выбор с весами по контексту (таблица ниже), фиксированный seed", "смоделировано"],
                    ["Точки съёмки машиной и панорамы", "Расставлены вдоль реальных улиц с шагом 20 и 50 м", "смоделировано"],
                    ["Фото жителей и уверенность ИИ на карте", "5% деревьев, уверенность 72–98%", "смоделировано"],
                    ["Анализ загруженного фото", "Gemini Vision через наш сервер", "реальный ИИ"],
                    ["Месяцы цветения и ценность для пчёл", "Справочники по медоносам, сверены вручную", "справочные"],
                    ["Фото растений", "Wikimedia Commons, автор и лицензия на каждом снимке", "реальные"],
                    ["Mapillary, NDVI Sentinel-2, дрон", "Следующий этап: заменят смоделированные виды", "план"],
                  ].map(([a, b, c]) => (
                    <tr key={a}>
                      <th scope="row" className="border-b border-line py-2.5 pr-3 text-left font-medium">{a}</th>
                      <td className="border-b border-line py-2.5 pr-3 text-muted">{b}</td>
                      <td className="border-b border-line py-2.5"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-xs ${c === "смоделировано" ? "bg-pollen-soft text-pollen-ink" : c === "план" ? "bg-sunken text-muted" : "bg-violet-soft text-violet"}`}>{c}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Почему смоделировали виды: в OSM у деревьев центра почти нет тега вида. Чтобы показать механику, мы раздали виды по типичному составу озеленения: аллеи вдоль арыков в основном карагач и тополь, в парках дуб и хвойные. Веса в процентах:</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {DIST.map(([ctx, list]) => {
                const sum = list.reduce((a, [, w]) => a + w, 0);
                return (
                  <div key={ctx} className="rounded-lg border border-line bg-surface p-3 text-sm">
                    <p className="mb-2 font-semibold">{ctx}</p>
                    <ul className="space-y-0.5">{list.map(([k, w]) => <li key={k} className="flex justify-between gap-2"><span>{TREE_SPECIES[k].name}</span><span className="font-mono text-muted">{Math.round((w / sum) * 100)}%</span></li>)}</ul>
                  </div>
                );
              })}
            </div>
            <p>Когда пройдёт обработка реальных снимков, эти веса заменятся видами, которые ИИ распознал на фото. Формулы ниже от этого не меняются.</p>
          </Section>

          <Section id="ai" title="Как работает ИИ">
            <p>Фото жителя уходит на наш сервер (роут <code className="font-mono text-sm">/api/analyze</code>). Ключ ИИ хранится только на сервере, в браузер не попадает. Сервер отправляет снимок в Gemini Vision с инструкцией и строгой JSON-схемой ответа: вид, тип (дерево, куст, цветник), состояние, цветёт ли сейчас, рамка в процентах кадра.</p>
            <p>Модель выбирает вид из нашей базы из 15 деревьев и 12 медоносов. Ценность для пчёл и месяцы цветения для известных видов берём из нашей базы, а не из ответа модели: так один и тот же вид всегда получает одну и ту же оценку.</p>
            <p>Если модель перегружена (ответ 503), сервер переключается на следующую в цепочке; если первая молчит 7 секунд, параллельно стартует вторая. Если ключа нет, сайт показывает пример сканирования и прямо об этом пишет.</p>
            <p>Отчёт для акимата (<code className="font-mono text-sm">/api/report</code>) устроен так же, но цифры и адреса в нём всегда из наших расчётов. ИИ пишет только связный текст: резюме, обоснования по точкам, первые шаги.</p>
          </Section>

          <Section id="grid" title="Сетка корма">
            <p>Район разбит на {meta.cols * meta.rows} ячеек по {meta.cellM} × {meta.cellM} м ({meta.cols} × {meta.rows}). Для каждой ячейки и каждого месяца считаем, сколько корма есть в радиусе {FORAGE_R} м от её центра:</p>
            <Formula>{`корм[ячейка, месяц] = Σ ценность(растение)
  по растениям в радиусе ${FORAGE_R} м,
  у которых ценность ≥ 1 и месяц входит в цветение

ценность: 0 нет пользы, 1 низкая, 2 средняя, 3 высокая`}</Formula>
            <p>Цвет ячейки: <b>нет корма</b> (0, оранжевый со штриховкой), <b>мало</b> (меньше 3), <b>есть</b> (3–7), <b>много</b> (8 и больше). Голод помечен штриховкой, а не только цветом: шкала читается при дальтонизме.</p>
            <p><b>Кормовой разрыв</b> района: месяцы сезона (март–октябрь), когда цветёт меньше 12% от пикового числа полезных деревьев. Сейчас это {monthsText(s.gapMonths)}:</p>
            <MonthStrip on={[3, 4, 5, 6, 7, 8, 9, 10].filter((m) => !s.gapMonths.includes(m as never))} gaps={s.gapMonths} label="Кормовой разрыв района" />
            <p><b>«Голодная» зелёная зона</b>: в радиусе {FORAGE_R} м не меньше 12 деревьев, но полезных из них меньше 20%. Сейчас таких {s.hungryShare}% от зелёных ячеек.</p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="mb-2 text-left text-sm font-semibold text-ink">Деревья района: ценность и цветение</caption>
                <thead><tr className="text-left text-xs text-muted"><th scope="col" className="border-b border-line py-2 pr-3">Вид</th><th scope="col" className="border-b border-line py-2 pr-3">Для пчёл</th><th scope="col" className="border-b border-line py-2">Цветёт</th></tr></thead>
                <tbody>
                  {Object.entries(TREE_SPECIES).map(([k, t]) => (
                    <tr key={k}><th scope="row" className="border-b border-line py-2 pr-3 text-left font-medium">{t.name}</th><td className="border-b border-line py-2 pr-3">{VALUE_LABEL[t.value]}</td><td className="border-b border-line py-2 font-mono text-xs">{t.bloom.length ? monthsText(t.bloom) : "не цветёт"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="recs" title="Формула рекомендаций">
            <p>Кандидаты: ячейки, где под дорогами меньше 70% площади и нет воды. Каждой ставим балл:</p>
            <Formula>{`балл = пустые_месяцы            (0–8, месяцы без корма)
     + 2.5 · голодная_зона       (зелень есть, но бесполезная)
     + 1.0 · мало_растений       (меньше 5 в радиусе)
     + 0.8 · парк                (проще сажать)
     + шум до 0.3                (фиксированный seed)`}</Formula>
            <p>Берём {d.recs.length} лучших ячеек так, чтобы между точками было не меньше 400 м: посадки распределяются по району, а не кучкуются. Для каждой точки жадно подбираем до трёх растений из базы медоносов:</p>
            <Formula>{`для каждого медоноса:
  польза = сколько пустых месяцев он закрывает
         + 0.5, если это дерево, а полезных деревьев рядом меньше 3
         − 0.9 × сколько раз он уже выбран в других точках
выбираем лучший, убираем закрытые месяцы, повторяем`}</Formula>
            <p>Штраф за повтор нужен, чтобы в районе не получилось восемь одинаковых клумб с астрой. Если рядом 8 и больше тополей и карагачей, точка помечается «заменить при плановой замене на липу или софору».</p>
          </Section>

          <Section id="corridors" title="Пчелиные коридоры">
            <p>Дикие пчёлы летают за кормом на 300–600 м. Поэтому для каждого месяца считаем, долетит ли пчела из зелёной ячейки до корма:</p>
            <Formula>{`связность[месяц] = доля зелёных ячеек (≥ 5 растений рядом),
  от центра которых до ближайшей ячейки с кормом
  в этом месяце не больше ${BEE_REACH} м`}</Formula>
            <p>Берём нижнюю границу ({BEE_REACH} м), чтобы не завышать результат. Самый голодный месяц района: {MONTH_FULL[s.hungryMonth]}. В нём связность сейчас <b>{s.reachBefore}%</b>, а после посадки всех {d.recs.length} рекомендаций <b>{s.reachAfter}%</b>.</p>
            <p>Линии на карте: остовное дерево между точками посадки (не длиннее {BEE_MAX} м, пунктир) и связь каждой посадки с ближайшей уже существующей зеленью, которая кормит в этом месяце (мелкий пунктир). В симуляторе всё это пересчитывается при каждой новой посадке.</p>
          </Section>

          <Section id="points" title="Баллы жителей">
            <p>Одни правила для сайта и сервера (src/lib/points.ts): {RULES_TEXT.map(([v, t]) => `${v} ${t}`).join("; ")}. Баллы считает только сервер, за пример сканирования баллов нет. Фото, распознавания и баллы сохраняются в базу одной транзакцией: если что-то не записалось, не записывается ничего, а дневной лимит нельзя обойти параллельной отправкой. Тот же файл и повторное фото того же места за сутки баллов не дают. У жителей без входа счёт пока хранится в браузере (демо).</p>
            <p>Фото попадает в общую базу наблюдений только с согласия автора (галочка «Добавить фото на карту»). Одно и то же дерево на фото разных жителей считается один раз: в ячейке около 25 м вид учитывается столько раз, сколько его было на одном самом подробном снимке, а не суммой по всем фото.</p>
          </Section>

          <Section id="limits" title="Ограничения, о которых мы знаем">
            <ul className="list-disc space-y-2 pl-5">
              <li>Виды деревьев смоделированы, поэтому точные проценты по району пока иллюстрация механики, а не замер.</li>
              <li>Рамки ИИ на фото приблизительные: модель видит кроны, но может объединить два соседних дерева.</li>
              <li>Радиус {FORAGE_R} м и порог {BEE_REACH} м общие для всех пчёл; у шмелей и медоносной пчелы дальность больше.</li>
              <li>Клумба в модели весит как одно дерево той же ценности. На деле 10 м² иссопа дают больше нектара, так что эффект посадок мы скорее занижаем.</li>
              <li>Температура «−4°C» на иллюстрации улицы: оценка для примера, а не замер.</li>
            </ul>
            <p><Link href="/map" className="font-semibold underline underline-offset-4">Проверить всё это на карте</Link></p>
          </Section>
        </div>
      </div>
    </div>
  );
}
