import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ViewTransition } from "react";
import { Footer } from "@/components/site/Footer";
import { Header, TabBar } from "@/components/site/Nav";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Один шрифт на весь сайт: Geist для заголовков и текста, Geist Mono для цифр и подписей
const geist = Geist({ variable: "--font-geist", subsets: ["latin", "cyrillic"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"], display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Hungry Bee: карта голодных для пчёл улиц Алматы", template: "%s · Hungry Bee" },
  description:
    "Где в центре Алматы пчёлам нечего есть с августа по октябрь и какие медоносы посадить. Для акимата и жителей. Abai Bol Hackathon 2026, кейс 3.",
  applicationName: "Hungry Bee",
  openGraph: {
    type: "website", locale: "ru_RU", siteName: "Hungry Bee",
    title: "Hungry Bee: карта голодных для пчёл улиц Алматы",
    description: "Где в центре Алматы пчёлам нечего есть осенью и что посадить.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0d0d0c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">
          Перейти к содержимому
        </a>
        <Header />
        <ViewTransition default="none" enter="page" exit="page">
          <main id="main" className="flex-1">{children}</main>
        </ViewTransition>
        <Footer />
        <TabBar />
      </body>
    </html>
  );
}
