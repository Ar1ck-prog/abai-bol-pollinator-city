import type { Metadata } from "next";
import { ReportApp } from "@/components/report/ReportApp";
import { PageShell } from "@/components/site/PageBackdrop";
import { getSummary, reportData } from "@/lib/data.server";
import { templateReport } from "@/lib/report";

export const metadata: Metadata = {
  title: "Отчёт для акимата",
  description: "План посадок медоносов в центре Алматы: приоритетные точки, ключевые цифры, ожидаемый эффект и первые шаги. Можно скачать в PDF.",
  alternates: { canonical: "/report" },
};

export default function ReportPage() {
  const { facts, zones, route } = reportData(null);
  const initial = templateReport(facts, zones, route);
  const s = getSummary();
  return (
    <PageShell src="/video/web/posters/aerial-city.jpg" pos="center 40%">
      <div className="wrap-page pb-8 pt-10 sm:pt-20">
        <div className="no-print mb-10 max-w-[62ch]">
          <p className="eyebrow">Для акимата</p>
          <h1 className="page-title mt-3 text-4xl font-bold leading-[1.05] sm:text-6xl">План посадок <em>для опылителей</em></h1>
          <p className="mt-4 text-muted sm:text-lg">Что, сколько и где сажать — по каждой точке и по району целиком. Выберите зоны, соберите текст с ИИ и скачайте PDF. Цифры и адреса всегда из расчёта по карте.</p>
        </div>
        <ReportApp initial={initial} zones={s.recs.map((r) => ({ index: r.index, short: r.short, closed: r.closed, plants: r.plants }))} />
      </div>
    </PageShell>
  );
}
