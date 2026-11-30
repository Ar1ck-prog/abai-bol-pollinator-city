import type { Metadata } from "next";
import { ScanApp } from "@/components/scan/ScanApp";
import { hasGeminiKey } from "@/lib/gemini.server";

export const metadata: Metadata = {
  title: "Сфотографировать улицу",
  description: "Загрузите фото двора или улицы: ИИ найдёт деревья, оценит пользу для пчёл, подскажет, что посадить, и начислит баллы.",
  alternates: { canonical: "/scan" },
};

export default function ScanPage() {
  return (
    <div className="wrap-page pb-8 pt-8 sm:pt-12">
      <div className="mb-8 max-w-[62ch]">
        <p className="eyebrow">Жителям</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-4xl">Сфотографируйте свою улицу и получите баллы</h1>
        <p className="mt-3 text-muted sm:text-lg">ИИ найдёт на снимке деревья и цветники, отметит, полезны ли они пчёлам, и подскажет, что посадить. Фото с координатами уточняют карту района.</p>
      </div>
      <ScanApp aiReady={hasGeminiKey()} />
    </div>
  );
}
