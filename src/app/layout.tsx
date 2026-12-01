import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Manrope, Playfair_Display } from "next/font/google";
import { ViewTransition } from "react";
import { Footer } from "@/components/site/Footer";
import { Header, TabBar } from "@/components/site/Nav";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// Заголовки: антиква с кириллицей, одна на весь сайт
const serif = Playfair_Display({ variable: "--font-serif", subsets: ["latin", "cyrillic"], weight: ["500", "600", "700"], style: ["normal", "italic"], display: "swap" });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "cyrillic"], display: "optional" });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin", "cyrillic"], weight: ["400", "600"], display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Pollinator City · карта корма для пчёл в Алматы", template: "%s · Pollinator City" },
  description:
    "AI-карта центра Алматы: где пчёлам нечего есть по месяцам, что и где посадить, чтобы корм был с марта по октябрь. Abai Bol Hackathon 2026, кейс 3.",
  applicationName: "Pollinator City",
  openGraph: {
    type: "website", locale: "ru_RU", siteName: "Pollinator City",
    title: "Pollinator City · город зелёный, но голодный для пчёл",
    description: "Карта кормовых разрывов для опылителей в центре Алматы и план посадок от ИИ.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f2ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1512" },
  ],
};

// Тема выставляется до первой отрисовки, без мигания.
const themeScript = `try{var t=localStorage.getItem("pc-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" suppressHydrationWarning className={`${serif.variable} ${manrope.variable} ${jetbrains.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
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
