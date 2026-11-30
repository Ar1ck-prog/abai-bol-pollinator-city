import type { Metadata } from "next";
import { Cabinet } from "@/components/me/Cabinet";

export const metadata: Metadata = {
  title: "Кабинет жителя",
  description: "Баллы за фото улиц, история, обмен на бонусы партнёров и рейтинг жителей района.",
  alternates: { canonical: "/me" },
  robots: { index: false },
};

export default function MePage() {
  return (
    <div className="wrap-page pb-8 pt-8 sm:pt-12">
      <div className="mb-8 max-w-[60ch]">
        <p className="eyebrow">Кабинет</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-4xl">Ваши баллы и бонусы</h1>
        <p className="mt-3 text-muted sm:text-lg">Каждое фото улицы уточняет карту. Баллы меняются на поездки, кофе и саженцы.</p>
      </div>
      <Cabinet />
    </div>
  );
}
