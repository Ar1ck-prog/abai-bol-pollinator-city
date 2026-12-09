import type { Metadata } from "next";
import { ScanApp } from "@/components/scan/ScanApp";
import { PageShell } from "@/components/site/PageBackdrop";
import { hasGeminiKey } from "@/lib/gemini.server";

export const metadata: Metadata = {
  title: "Сфотографировать улицу",
  description: "Загрузите фото двора или улицы: ИИ найдёт деревья, оценит пользу для пчёл, подскажет, что посадить, и начислит баллы.",
  alternates: { canonical: "/scan" },
};

export default function ScanPage() {
  return (
    <PageShell src="/video/web/posters/bumblebee-hyssop.jpg" pos="70% 45%">
      <div className="wrap-page pb-8 pt-10 sm:pt-20">
        <div className="mb-10 max-w-[62ch]">
          <p className="eyebrow">Жителям</p>
          <h1 className="page-title mt-3 text-4xl font-bold leading-[1.05] sm:text-6xl">Сфотографируйте улицу — <em>получите баллы</em></h1>
          <p className="mt-4 text-muted sm:text-lg">ИИ найдёт на снимке деревья и цветники, отметит, полезны ли они пчёлам, и подскажет, что посадить. Фото с координатами уточняют карту района.</p>
        </div>
        <ScanApp aiReady={hasGeminiKey()} />
      </div>
    </PageShell>
  );
}
