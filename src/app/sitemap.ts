import type { MetadataRoute } from "next";
import { getSummary } from "@/lib/data.server";
import { SITE_URL } from "@/lib/site";
import { PLANTS } from "@/lib/species";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages = ["", "/map", "/plants", "/how", "/scan", "/report", "/about"].map((p) => ({ url: `${SITE_URL}${p}`, lastModified: now }));
  return [
    ...pages,
    ...PLANTS.map((p) => ({ url: `${SITE_URL}/plants/${p.id}`, lastModified: now })),
    ...getSummary().recs.map((r) => ({ url: `${SITE_URL}/zone/${r.index}`, lastModified: now })),
  ];
}
