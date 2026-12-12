import type { Metadata } from "next";
import Link from "next/link";
import { CREDITS, PLANT_BY_ID, TREE_SPECIES } from "@/lib/species";

export const metadata: Metadata = {
  title: "О проекте и команде",
  description: "Проект Hungry Bee команды Ctrl+Alt+Win на Abai Bol Hackathon 2026, источники данных, лицензии фото и что в прототипе смоделировано.",
  alternates: { canonical: "/about" },
};

const TEAM = [
  ["Арлан", "Дизайн и фронтенд", "интерфейс, карта, загрузка фото, кабинет жителя"],
  ["Сункар", "Бэкенд, данные и ИИ", "первый прототип, карта центра из OSM, распознавание фото, оценка районов"],
  ["Ален", "Тестирование", "баги, тестовый набор фото, проверка демо"],
  ["Самихан", "Презентация", "питч, видео, описание проекта, сдача материалов"],
];

const SOURCES = [
  ["OpenStreetMap", "улицы, здания, парки, реки, положения деревьев", "ODbL", "https://www.openstreetmap.org/copyright"],
  ["OpenFreeMap", "векторная подложка карты (стили liberty и dark)", "бесплатно, без ключа", "https://openfreemap.org"],
  ["Wikimedia Commons", "фото деревьев и медоносов", "CC BY, CC BY-SA, public domain (по каждому фото ниже)", "https://commons.wikimedia.org"],
  ["Gemini API (Google)", "распознавание растений на фото, текст отчёта", "через наш сервер, ключ не публикуется", "https://ai.google.dev"],
  ["Nominatim", "поиск адресов на карте", "данные OSM, ODbL", "https://nominatim.org"],
];

export default function AboutPage() {
  const nameOf = (k: string) => PLANT_BY_ID[k]?.name ?? TREE_SPECIES[k]?.name ?? k;
  return (
    <div className="wrap-page pb-8 pt-8 sm:pt-12">
      <header className="max-w-[62ch]">
        <p className="eyebrow">О проекте</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-4xl">Hungry Bee: решение кейса 3 «Pollinator City», Abai Bol Hackathon 2026</h1>
        <p className="mt-3 text-muted sm:text-lg">Сервис находит места в городе, где пчёлам и другим опылителям нечего есть, и подсказывает, что и где посадить, чтобы корм был с марта по октябрь. Пилотная зона: центр Алматы вокруг парка 28 гвардейцев-панфиловцев.</p>
      </header>

      <section aria-labelledby="honest-h" className="mt-10 rounded-xl border border-pollen bg-pollen-soft p-5 sm:p-6">
        <h2 id="honest-h" className="font-sans text-lg font-bold">Какие данные настоящие</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
          <li><b>Настоящее:</b> карта всей Алматы (703 км², сетка 200 м) с детальным центром (сетка 80 м), положения деревьев из OpenStreetMap, виды деревьев по подтверждённым наблюдениям GBIF.org, расчёт сетки корма, рекомендаций и коридоров, анализ загруженных фото через ИИ, фото и баллы жителей в базе, рейтинг, отчёт.</li>
          <li><b>Пока неизвестно:</b> вид большинства деревьев — его никто не подтвердил, поэтому такие деревья на карте серые и в расчёт корма не входят. Партнёры бонусов условные до пилота с акиматом.</li>
          <li><b>Иллюстрация:</b> улица «до и после» и цифра −4°C на ней.</li>
        </ul>
        <p className="mt-3 text-sm">Подробно с формулами: <Link href="/how" className="font-semibold underline underline-offset-4">«Как работает»</Link>.</p>
      </section>

      <section aria-labelledby="team-h" className="mt-12">
        <h2 id="team-h" className="text-2xl font-bold">Команда</h2>
        <ul className="mt-5 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map(([n, r, d]) => (
            <li key={n} className="bg-surface p-5">
              <p className="font-display text-xl font-medium">{n}</p>
              <p className="mt-1 text-sm font-semibold text-pollen-ink">{r}</p>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">Код и история разработки: <a href="https://github.com/Ar1ck-prog/abai-bol-pollinator-city" className="underline underline-offset-4 hover:text-ink" rel="noopener noreferrer" target="_blank">github.com/Ar1ck-prog/abai-bol-pollinator-city</a></p>
      </section>

      <section aria-labelledby="src-h" className="mt-12">
        <h2 id="src-h" className="text-2xl font-bold">Источники данных</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Источники данных и лицензии</caption>
            <thead><tr className="text-left text-xs text-muted"><th scope="col" className="border-b border-line py-2 pr-3">Источник</th><th scope="col" className="border-b border-line py-2 pr-3">Что берём</th><th scope="col" className="border-b border-line py-2">Условия</th></tr></thead>
            <tbody>
              {SOURCES.map(([n, w, l, u]) => (
                <tr key={n}>
                  <th scope="row" className="border-b border-line py-2.5 pr-3 text-left font-semibold"><a href={u} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">{n}</a></th>
                  <td className="border-b border-line py-2.5 pr-3 text-muted">{w}</td>
                  <td className="border-b border-line py-2.5 text-muted">{l}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="photo-h" className="mt-12">
        <h2 id="photo-h" className="text-2xl font-bold">Лицензии фото</h2>
        <ul className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(CREDITS).map(([k, [author, lic, url]]) => (
            <li key={k} className="flex flex-col border-b border-line pb-2">
              <span className="font-semibold">{nameOf(k)}</span>
              <span className="text-muted"><a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">{author}</a>, {lic}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
