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


const TOC = [
  ["limits", "Ограничения"],
  ["data", "Данные: что реально, что смоделировано"],
  ["ai", "Как работает ИИ"],
  ["grid", "Сетка корма"],
  ["recs", "Формула рекомендаций"],
  ["corridors", "Пчелиные коридоры"],
  ["points", "Баллы жителей"],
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
    <div className="how-atmo">
    <div className="wrap-page relative pb-8 pt-8 sm:pt-12">
      <header className="max-w-[64ch]">
        <p className="eyebrow">Как работает</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-5xl sm:leading-[1.05]">Откуда цифры на карте и как мы их считаем</h1>
        <p className="mt-4 text-lg text-muted">Какие данные настоящие, что смоделировано и какие формулы стоят за каждым цветом. Код расчёта один для карты, симулятора, отчёта и главной.</p>
      </header>

      {/* сводка: те же числа, что на главной и на карте (getSummary) */}
      <dl className="mt-8 grid max-w-4xl grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [s.trees.toLocaleString("ru-RU"), "деревьев на карте центра"],
          [String(s.identified), "с подтверждённым видом"],
          [String(meta.cols * meta.rows), `ячеек ${meta.cellM} × ${meta.cellM} м`],
          [`${s.reachBefore} → ${s.reachAfter}%`, "улиц с кормом до и после посадок"],
        ].map(([v, t]) => (
          <div key={t} className="how-card p-4 sm:p-5">
            <dt className="sr-only">{t}</dt>
            <dd className="font-display text-3xl font-semibold tabular-nums text-pollen-ink sm:text-4xl">{v}</dd>
            <dd className="mt-1 text-sm text-muted">{t}</dd>
          </div>
        ))}
      </dl>

      {/* ограничения — заметно и в начале, а не в конце */}
      <aside id="limits" aria-labelledby="limits-h" className="how-card how-limits mt-6 max-w-4xl scroll-mt-24 p-5 sm:p-6">
        <h2 id="limits-h" className="text-xl font-semibold sm:text-2xl">Ограничения, о которых мы знаем</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px]">
          <li>Вид подтверждён только у {s.identified} из {s.trees.toLocaleString("ru-RU")} деревьев (наблюдения GBIF, фото жителей). Остальные не считаются ни полезными, ни бесполезными, поэтому корм по району занижен.</li>
          <li>Радиус {FORAGE_R} м и порог {BEE_REACH} м общие для всех пчёл; у шмелей и медоносной пчелы дальность больше.</li>
          <li>Клумба в модели весит как одно дерево той же ценности, так что эффект посадок мы скорее занижаем.</li>
          <li>Рамки ИИ на фото приблизительные: модель может объединить два соседних дерева.</li>
        </ul>
      </aside>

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
                    ["Вид дерева", `Только подтверждённые наблюдения GBIF.org (iNaturalist и др., CC0/CC BY/CC BY-NC): ${s.identified} из ${s.trees.toLocaleString("ru-RU")} деревьев. У остальных вид не определён`, "реальные"],
                    ["Фото жителей", "Supabase: фото, распознавания ИИ и баллы, рейтинг из базы", "реальные"],
                    ["Анализ загруженного фото", "Gemini Vision через наш сервер", "реальный ИИ"],
                    ["Месяцы цветения и ценность для пчёл", "Справочники по медоносам, сверены вручную", "справочные"],
                    ["Фото растений", "Wikimedia Commons, автор и лицензия на каждом снимке", "реальные"],
                    ["Mapillary, NDVI Sentinel-2, дрон", "Следующий этап: определят виды остальных деревьев", "план"],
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
          </Section>

          <Section id="ai" title="Как работает ИИ">
            <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label="Путь фото">
              {["Фото жителя", "Gemini Vision", "Вид растения", "Оценка из нашей базы"].map((t, i) => (
                <li key={t} className="flex items-center gap-2">{i > 0 && <span aria-hidden className="text-pollen-ink">→</span>}<span className="how-card rounded-full px-3 py-1.5">{t}</span></li>
              ))}
            </ol>
            <p>ИИ только узнаёт растение на фото: вид выбирается из нашей базы (15 деревьев и 12 медоносов). Ценность для пчёл и месяцы цветения берём из базы, а не из ответа модели, поэтому один и тот же вид всегда получает одну оценку. В отчёте для акимата цифры и адреса тоже из наших расчётов, ИИ пишет только связный текст.</p>
            <details className="more how-card px-4 py-3">
              <summary className="flex cursor-pointer items-center justify-between gap-3 font-semibold">Для разработчиков</summary>
              <div className="mt-3 space-y-3 text-[15px] text-muted">
                <p>Фото уходит на роут <code className="font-mono text-sm">/api/analyze</code>; ключ ИИ хранится только на сервере. Сервер отправляет снимок в Gemini Vision со строгой JSON-схемой ответа: вид, тип (дерево, куст, цветник), состояние, цветёт ли сейчас, рамка в процентах кадра.</p>
                <p>Если модель перегружена (ответ 503), сервер переключается на следующую в цепочке; если первая молчит 7 секунд, параллельно стартует вторая. Без ключа сайт показывает пример сканирования и прямо об этом пишет. Отчёт: <code className="font-mono text-sm">/api/report</code>.</p>
              </div>
            </details>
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
            <p><b>«Голодная» зелёная зона</b>: в радиусе {FORAGE_R} м не меньше 12 деревьев, но полезных из них меньше 20%. Пока вид известен лишь у {s.identified} деревьев, под это правило попадает почти вся зелень центра; с каждым фото жителей оценка уточняется.</p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="mb-2 text-left text-sm font-semibold text-ink">Деревья района: ценность и цветение</caption>
                <thead><tr className="text-left text-xs text-muted"><th scope="col" className="border-b border-line py-2 pr-3">Вид</th><th scope="col" className="border-b border-line py-2 pr-3">Для пчёл</th><th scope="col" className="border-b border-line py-2">Цветёт</th></tr></thead>
                <tbody>
                  {Object.entries(TREE_SPECIES).filter(([, t]) => !t.unknown).map(([k, t]) => (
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

          <p className="border-t border-line pt-10"><Link href="/map" className="btn-honey">Проверить всё это на карте</Link></p>
        </div>
      </div>
    </div>
    </div>
  );
}
