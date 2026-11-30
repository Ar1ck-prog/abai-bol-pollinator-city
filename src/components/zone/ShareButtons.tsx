"use client";

import { useState } from "react";
import { IconShare } from "../icons";
import { btn } from "../ui";
import { SITE_URL } from "@/lib/site";

export function ShareButtons({ index, title }: { index: number; title: string }) {
  const [msg, setMsg] = useState("");
  const url = () => `${window.location.origin}/zone/${index}`;
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title, url: url() }); return; }
      await navigator.clipboard.writeText(url());
      setMsg("Ссылка скопирована");
    } catch { setMsg(url()); }
  };
  const enc = (s: string) => encodeURIComponent(s);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={share} className={btn("secondary", "lg")}><IconShare size={20} />Поделиться</button>
      <a className={btn("quiet", "lg")} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${enc(`${SITE_URL}/zone/${index}`)}&text=${enc(title)}`}>Telegram</a>
      <a className={btn("quiet", "lg")} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${enc(`${title} ${SITE_URL}/zone/${index}`)}`}>WhatsApp</a>
      <span role="status" className="text-sm text-muted">{msg}</span>
    </div>
  );
}
