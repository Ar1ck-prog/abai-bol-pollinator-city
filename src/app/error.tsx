"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="wrap-page py-20" role="alert">
      <h1 className="text-2xl font-bold sm:text-4xl">Страница не загрузилась</h1>
      <p className="mt-3 max-w-[56ch] text-muted">Скорее всего, оборвалось соединение. Данные района на месте: попробуйте ещё раз.</p>
      <Button variant="ink" size="lg" className="mt-6" onClick={reset}>Попробовать ещё раз</Button>
    </div>
  );
}
