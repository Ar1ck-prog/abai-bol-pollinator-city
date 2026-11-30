import { NextResponse } from "next/server";
import { HttpError } from "./supabase";

/** Единый формат ошибок: { error: "текст" } + правильный HTTP-статус. */
export function handle<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A): Promise<Response> => {
    try {
      return await fn(...a);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Внутренняя ошибка сервера" }, { status: 500 });
    }
  };
}

export function parseMonth(v: string | null): number {
  if (v == null || v === "") return new Date(Date.now() + 5 * 3600e3).getUTCMonth() + 1; // текущий месяц по Алматы
  const m = Number(v);
  if (!Number.isInteger(m) || m < 1 || m > 12) throw new HttpError(400, "month должен быть от 1 до 12");
  return m;
}
