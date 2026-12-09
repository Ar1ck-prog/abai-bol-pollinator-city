import type { Metadata } from "next";
import { ReportApp } from "@/components/report/ReportApp";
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
    <div className="wrap-page pb-8 pt-8 sm:pt-12">
      <div className="no-print mb-8 max-w-[62ch]">
        <p className="eyebrow">Для акимата</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-4xl">Отчёт по посадкам для опылителей</h1>
        <p className="mt-3 text-muted sm:text-lg">Выберите зоны, соберите текст с ИИ и скачайте PDF. Цифры и адреса всегда берутся из расчёта по карте, ИИ только пишет связный текст.</p>
      </div>
      <ReportApp initial={initial} zones={s.recs.map((r) => ({ index: r.index, short: r.short, closed: r.closed, plants: r.plants }))} />
    </div>
  );
}
