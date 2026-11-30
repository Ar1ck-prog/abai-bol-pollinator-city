import type { ReactNode } from "react";

export const metadata = { title: "Pollinator City", description: "Где в Алматы пчёлам нечего есть и что там посадить" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
