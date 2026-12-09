import type { Metadata } from "next";
import { Cabinet } from "@/components/me/Cabinet";
import { PageShell } from "@/components/site/PageBackdrop";

export const metadata: Metadata = {
  title: "Кабинет жителя",
  description: "Баллы за фото улиц, история, обмен на бонусы партнёров и рейтинг жителей района.",
  alternates: { canonical: "/me" },
  robots: { index: false },
};

export default function MePage() {
  return (
    <PageShell src="/video/web/posters/bee-phacelia.jpg" pos="70% 40%">
      <div className="wrap-page pb-8 pt-10 sm:pt-20">
        <div className="mb-10 max-w-[60ch]">
          <p className="eyebrow">Кабинет жителя</p>
          <h1 className="page-title mt-3 text-4xl font-bold leading-[1.05] sm:text-6xl">Ваши баллы <em>и бонусы</em></h1>
          <p className="mt-4 text-muted sm:text-lg">Каждое фото улицы уточняет карту. Баллы меняются на поездки, кофе и саженцы.</p>
        </div>
        <Cabinet />
      </div>
    </PageShell>
  );
}
