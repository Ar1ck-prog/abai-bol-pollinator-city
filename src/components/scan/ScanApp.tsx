"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MonthStrip } from "../MonthStrip";
import { IconCamera, IconCoin, IconPin, IconScan, IconSpark } from "../icons";
import { btn } from "../ui";
import { RULES_TEXT } from "@/lib/points";
import { DEMO_PHOTO, DEMO_RESULT, NO_POINTS, type AnalyzeResponse, type ScanObject } from "@/lib/scan";
import { PLANT_BY_ID, VALUE_LABEL, monthsText, photoOf } from "@/lib/species";
import { earn, flyCoin, useWallet } from "@/lib/wallet";

type Geo = { state: "idle" | "asking" | "ok" | "denied" | "unavailable"; lat?: number; lng?: number };
type Phase = "empty" | "ready" | "scanning" | "done" | "error";

/** Сжимаем фото в браузере до 1280 px: отправка быстрее, ИИ видит то же самое. */
async function shrink(file: File): Promise<Blob> {
  let bmp: ImageBitmap | null = null;
  try {
    bmp = await createImageBitmap(file);
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 900_000 && file.type === "image/jpeg") return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.82));
  } catch { return file; } finally { bmp?.close(); } // на телефоне битмапы большие: освобождаем сразу
}

/** Имя файла по его настоящему типу: не выдаём PNG за JPEG. */
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const DUP_TEXT: Record<string, string> = {
  same_file: "это фото уже есть в базе",
  same_place: "с этого места уже было фото за сутки",
  daily_limit: "дневной лимит фото с баллами исчерпан",
};

function Boxes({ objects }: { objects: ScanObject[] }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {objects.map((o, i) => {
        const [x, y, w, h] = o.box;
        if (w < 1 || h < 1) return null;
        const warn = /сух|повр|бол|авар/i.test(o.state), good = o.value >= 2;
        const color = warn ? "#E0563B" : good ? "#D99A0B" : "var(--violet)";
        return (
          <div key={i} className="scan-box absolute rounded-md border-2" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, borderColor: color, boxShadow: `0 0 0 1px rgb(255 255 255 / .5), 0 0 14px ${color}`, animationDelay: `${i * 0.2}s` }}>
            <span className={`absolute -top-6 whitespace-nowrap rounded-[5px] px-1.5 py-0.5 font-mono text-[0.6875rem] font-semibold text-white ${x + w > 75 ? "right-[-2px]" : "left-[-2px]"}`} style={{ background: warn ? "#C24E36" : good ? "#9A6A00" : "#5B3FC0" }}>
              {o.label} · {o.state}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ScanApp({ aiReady }: { aiReady: boolean }) {
  const wallet = useWallet();
  const [phase, setPhase] = useState<Phase>("empty");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [geo, setGeo] = useState<Geo>({ state: "idle" });
  const [res, setRes] = useState<AnalyzeResponse | null>(null);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  // согласие на публикацию: без него фото только анализируется и не попадает в базу и на карту
  const [publish, setPublish] = useState(false);
  const balRef = useRef<HTMLElement>(null);
  const analyzeRef = useRef<HTMLButtonElement>(null);
  const demoRef = useRef<HTMLButtonElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const askGeo = () => {
    if (!("geolocation" in navigator)) { setGeo({ state: "unavailable" }); return; }
    setGeo({ state: "asking" });
    navigator.geolocation.getCurrentPosition(
      (p) => setGeo({ state: "ok", lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => setGeo({ state: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  };

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setErr("Нужно фото в формате JPEG, PNG или WebP."); setPhase("error"); return; }
    setFile(f); setDemo(false); setRes(null); setErr("");
    setPreview(URL.createObjectURL(f));
    setPhase("ready");
    if (geo.state === "idle") askGeo();
  };

  const finish = async (r: AnalyzeResponse, label: string, from: Element | null) => {
    setRes(r);
    setPhase("done");
    // баллы только за настоящий скан: пример можно запускать сколько угодно, счёт не растёт
    if (r.mode !== "ai" || r.points.total <= 0) return;
    await new Promise((x) => setTimeout(x, 400 + r.result.objects.length * 200));
    await flyCoin(from, balRef.current, r.points.total);
    earn(label, r.points.total, true);
  };

  const analyze = async () => {
    if (!file) return;
    setPhase("scanning"); setErr("");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 60_000);
    try {
      const blob = await shrink(file);
      const fd = new FormData();
      fd.append("file", new File([blob], `photo.${EXT[blob.type] ?? "jpg"}`, { type: blob.type || file.type }));
      if (geo.lat != null && geo.lng != null) { fd.append("lat", String(geo.lat)); fd.append("lng", String(geo.lng)); }
      if (publish) fd.append("publish", "1");
      const r = await fetch("/api/analyze", { method: "POST", body: fd, signal: ctrl.signal });
      const j = (await r.json()) as AnalyzeResponse & { error?: string };
      if (!r.ok || j.error) throw new Error(j.error || "Не удалось проанализировать фото.");
      if (j.mode === "demo") { setDemo(true); setPreview(null); }
      await finish(j, j.mode === "demo" ? "Пример скана" : `Фото: ${j.result.scene.slice(0, 40) || "улица"}`, analyzeRef.current);
    } catch (e) {
      setErr(e instanceof Error && e.name !== "AbortError" ? e.message : "ИИ не ответил за минуту. Попробуйте ещё раз.");
      setPhase("error");
    } finally {
      clearTimeout(t);
    }
  };

  const runDemo = async () => {
    setFile(null); setPreview(null); setDemo(true); setRes(null); setErr("");
    setPhase("scanning");
    await new Promise((x) => setTimeout(x, matchMedia("(prefers-reduced-motion: reduce)").matches ? 200 : 2000));
    await finish({ mode: "demo", reason: "example", result: DEMO_RESULT, points: NO_POINTS }, "Пример скана", demoRef.current);
  };

  const r = res?.result;
  const scanning = phase === "scanning";
  const showMedia = demo || preview;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section aria-labelledby="scan-h" className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 id="scan-h" className="sr-only">Анализ фото</h2>
        {showMedia ? (
          <div className={`relative overflow-hidden rounded-lg border border-line bg-sunken ${demo ? "mx-auto w-fit" : ""} ${scanning ? "is-scanning" : ""}`}>
            {demo ? (
              // eslint-disable-next-line @next/next/no-img-element -- фото примера, рамки ИИ в долях кадра
              <img src={DEMO_PHOTO} alt="Пример: улица в центре Алматы, тополь и карагачи" className="block h-auto max-h-[70vh] w-auto max-w-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- локальное превью выбранного файла (blob:), next/image тут не нужен
              <img src={preview!} alt="Выбранное фото" className="block h-auto max-h-[70vh] w-full object-contain" />
            )}
            {scanning && <div className="scan-beam" aria-hidden />}
            {phase === "done" && r && <Boxes objects={r.objects} />}
          </div>
        ) : (
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
            className={`grid min-h-56 cursor-pointer place-items-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${over ? "border-pollen bg-pollen-soft" : "border-pollen/30 hover:border-pollen/70"}`}>
            <span className="grid size-16 place-items-center rounded-full bg-pollen text-[#1a1205] shadow-[0_0_0_8px_color-mix(in_oklab,var(--pollen)_18%,transparent)]"><IconScan size={30} /></span>
            <span className="max-w-xs text-muted">Сфотографируйте двор, улицу или сквер. На компьютере можно перетащить фото сюда.</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label="Выбрать фото" />
          </label>
        )}

        <input ref={camRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pick(e.target.files?.[0])} />
        <input ref={galRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pick(e.target.files?.[0])} />

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => camRef.current?.click()} className={btn("secondary", "md")}><IconCamera size={18} />Сделать фото</button>
          <button type="button" onClick={() => galRef.current?.click()} className={btn("secondary", "md")}>Выбрать из галереи</button>
          <button ref={analyzeRef} type="button" onClick={analyze} disabled={!file || scanning}
            className={btn("violet", "md", "grow sm:grow-0")}>
            <IconSpark size={18} />{scanning && !demo ? "Сканирую…" : "Анализировать фото"}
          </button>
          <button ref={demoRef} type="button" onClick={runDemo} disabled={scanning} className={btn("quiet", "md")}>Показать пример сканирования</button>
        </div>

        <label className="mt-4 flex items-start gap-2.5 text-sm">
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--pollen)]" />
          <span>
            Добавить фото на карту наблюдений
            <span className="block text-muted">Фото и найденные растения сохранятся в общей базе и уточнят карту. Не снимайте лица и номера машин крупно.</span>
          </span>
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted" aria-live="polite">
          <span className="inline-flex items-center gap-1.5">
            <IconPin size={16} />
            {geo.state === "ok" ? `Координаты: ${geo.lat!.toFixed(5)}, ${geo.lng!.toFixed(5)}`
              : geo.state === "asking" ? "Определяю место…"
              : geo.state === "denied" ? "Геолокация выключена: фото учтём без точки на карте"
              : geo.state === "unavailable" ? "Место не определилось: фото учтём без точки на карте"
              : <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={askGeo}>Добавить место съёмки</button>}
          </span>
          {scanning && <span>{demo ? "Сканирую пример улицы…" : "ИИ смотрит на фото, обычно 5–20 секунд…"}</span>}
          {!aiReady && phase === "empty" && <span>ИИ на сервере не подключён: анализ покажет пример.</span>}
        </div>

        {phase === "error" && (
          <div role="alert" className="mt-4 rounded-md border border-hungry bg-hungry-soft p-3 text-sm text-hungry-ink">
            {err} <button type="button" onClick={runDemo} className="ml-1 font-semibold underline underline-offset-4">Показать пример</button>
          </div>
        )}

        {phase === "done" && r && res && (
          <div className="mt-6 space-y-4 border-t border-line pt-5">
            <p className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs ${res.mode === "ai" ? "bg-violet-soft text-violet" : "bg-pollen-soft text-pollen-ink"}`}>
                {res.mode === "ai" ? `Результат ИИ · ${res.model}` : res.reason === "no-key" ? "Пример: ключ ИИ не настроен на сервере" : "Пример сканирования"}
              </span>
              {res.location && <span className="text-xs text-muted">{res.location.inDistrict ? "фото в зоне карты" : "фото вне зоны карты прототипа"}</span>}
            </p>
            <p className="text-lg">{r.scene}</p>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted">Зелень в кадре</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken"><span className="block h-full origin-left rounded-full bg-fed" style={{ transform: `scaleX(${r.greenShare / 100})` }} /></span>
              <span className="font-mono">{r.greenShare}%</span>
            </div>
            {r.objects.length ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">Растения на фото</caption>
                  <thead><tr className="text-left text-xs text-muted">{["Растение", "Состояние", "Для пчёл", "Цветёт"].map((h) => <th key={h} scope="col" className="border-b border-line py-2 pr-3 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {r.objects.map((o, i) => (
                      <tr key={i}>
                        <td className="border-b border-line py-2 pr-3 font-medium">{o.label}</td>
                        <td className="border-b border-line py-2 pr-3">{o.state}</td>
                        <td className="border-b border-line py-2 pr-3"><span className={`whitespace-nowrap rounded-sm px-1.5 py-0.5 font-mono text-xs ${["bg-sunken text-muted", "bg-sunken text-ink", "bg-pollen-soft text-pollen-ink", "bg-t3 text-white"][o.value]}`}>{VALUE_LABEL[o.value]}</span></td>
                        <td className="border-b border-line py-2 pr-3 font-mono text-xs">{o.bloom.length ? monthsText(o.bloom) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-muted">Деревьев и цветников на фото не нашлось. Попробуйте снять так, чтобы в кадр попали кроны.</p>}
            {r.emptyMonths.length > 0 && (<div><p className="mb-1.5 text-sm text-muted">Без корма для пчёл:</p><MonthStrip on={[]} gaps={r.emptyMonths} label="Пустые месяцы на фото" /></div>)}
            {r.verdict && <p>{r.verdict}</p>}
            {(r.recommend.plants.length > 0 || r.recommend.text) && (
              <div className="rounded-lg border border-pollen/30 bg-pollen-soft/60 p-3">
                <p className="text-sm font-semibold">Что посадить здесь</p>
                {r.recommend.text && <p className="mt-1 text-sm">{r.recommend.text}</p>}
                <ul className="mt-2 flex flex-wrap gap-2">
                  {r.recommend.plants.map((id) => PLANT_BY_ID[id] && (
                    <li key={id}><Link href={`/plants/${id}`} className="flex items-center gap-2 rounded-md bg-surface py-1 pl-1 pr-3 text-sm font-semibold hover:outline-1 hover:outline-violet">
                      <Image src={photoOf(id)} alt="" width={32} height={32} className="size-8 rounded-sm object-cover" />{PLANT_BY_ID[id].name}
                    </Link></li>
                  ))}
                </ul>
              </div>
            )}
            <p className="font-semibold text-violet">
              {res.mode === "demo" ? "За пример баллы не начисляются."
                : res.duplicate ? `Без баллов: ${DUP_TEXT[res.duplicate]}.`
                : `+${res.points.total} баллов: ${res.points.reason}.`}
            </p>
            {res.mode === "ai" && (
              <p className="text-sm text-muted">
                {res.saved ? "Фото добавлено на карту наблюдений." : publish ? "Фото не сохранено: нет координат в Алматы или база наблюдений сейчас недоступна." : "Фото не сохранялось: вы не отметили «Добавить на карту»."}
              </p>
            )}
          </div>
        )}
      </section>

      <aside aria-labelledby="wallet-h" className="h-fit rounded-xl border border-line bg-surface p-4 sm:p-6 lg:sticky lg:top-24">
        <h2 id="wallet-h" className="font-sans text-base font-bold">Мои баллы</h2>
        <p className="mt-2 flex items-baseline gap-2">
          <b ref={balRef} className="inline-block font-display text-4xl font-medium tabular">{wallet.points}</b>
          <span className="text-sm text-muted">баллов · демо-счёт</span>
        </p>
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
          {RULES_TEXT.map(([v, k]) => (
            <div key={k} className="contents"><dt>{k}</dt><dd className="m-0 text-right font-mono text-violet">{v}</dd></div>
          ))}
        </dl>
        <Link href="/me" className={btn("ink", "md", "mt-5 w-full")}><IconCoin size={18} />Потратить в кабинете</Link>
        {wallet.history.length > 1 && (
          <ul className="mt-4 space-y-1 text-xs text-muted">
            {wallet.history.slice(-4).reverse().map((h, i) => (<li key={i} className="flex justify-between gap-3"><span className="truncate">{h.t}</span><span className="font-mono">{h.v > 0 ? "+" : ""}{h.v}</span></li>))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted">Сколько баллов дать, решает сервер по этим правилам. Без входа в аккаунт счёт хранится в этом браузере (демо); у вошедших жителей баллы записываются в базу.</p>
      </aside>
    </div>
  );
}
