import Link from "next/link";
import { IconMap } from "@/components/icons";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="wrap-page py-20">
      <p className="eyebrow">Ошибка 404</p>
      <h1 className="mt-2 max-w-[20ch] text-2xl font-bold sm:text-4xl">Такой страницы нет, но пчёлам всё ещё нужен корм</h1>
      <p className="mt-3 max-w-[56ch] text-muted">Возможно, ссылка устарела. Начните с карты района или с каталога медоносов.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Открыть карту</ButtonLink>
        <Link href="/plants" className="inline-flex min-h-12 items-center px-2 font-semibold underline underline-offset-4">Каталог медоносов</Link>
      </div>
    </div>
  );
}
