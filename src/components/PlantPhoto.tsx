import Image from "next/image";
import { CREDITS, photoOf } from "@/lib/species";

/** Фото растения с обязательной подписью автора и лицензии (Wikimedia Commons). */
export function PlantPhoto({ id, alt, sizes, className = "", priority = false, credit = true }: {
  id: string; alt: string; sizes: string; className?: string; priority?: boolean; credit?: boolean;
}) {
  const c = CREDITS[id];
  return (
    <figure className={`relative m-0 overflow-hidden bg-sunken ${className}`}>
      <Image src={photoOf(id)} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      {credit && c && (
        <figcaption className="absolute bottom-1.5 right-1.5 z-10 max-w-[92%] truncate rounded-[5px] bg-black/60 px-1.5 py-0.5 text-[0.625rem] leading-tight text-white">
          Фото: <a href={c[2]} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{c[0]}</a>, {c[1]}
        </figcaption>
      )}
    </figure>
  );
}
