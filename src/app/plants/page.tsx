import type { Metadata } from "next";
import { Catalog } from "@/components/plants/Catalog";
import { PageShell } from "@/components/site/PageBackdrop";
import { getSummary } from "@/lib/data.server";
import { monthsInText } from "@/lib/species";

export const metadata: Metadata = {
  title: "Медоносы для Алматы",
  description: "12 медоносов для городских посадок в Алматы: деревья, клумбы и цветущие газоны. Когда цветут, где сажать, какие пустые месяцы закрывают.",
  alternates: { canonical: "/plants" },
};

export default function PlantsPage() {
  const s = getSummary();
  return (
    <PageShell src="/video/web/posters/bee-phacelia.jpg" pos="center 45%">
      <div className="wrap-page pb-8 pt-10 sm:pt-20">
        <div className="mb-10 max-w-[62ch]">
          <p className="eyebrow">Что сажать</p>
          <h1 className="page-title mt-3 text-4xl font-bold leading-[1.05] sm:text-6xl">Медоносы <em>для центра Алматы</em></h1>
          <p className="mt-4 text-muted sm:text-lg">
            Растения, которые выдерживают городской климат и кормят пчёл. Красным в календаре отмечены месяцы, когда пчёлам в районе сейчас нечего есть: {monthsInText(s.gapMonths)}. Рекомендации на карте подбираются только из этого списка.
          </p>
        </div>
        <Catalog gaps={s.gapMonths} />
      </div>
    </PageShell>
  );
}
