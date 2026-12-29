import type { MetadataRoute } from "next";
import { getHome } from "@/lib/api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const home = await getHome();
  const urls = ["/", "/charts", "/categories", "/artists", "/albums"];
  if (home) {
    urls.push(...[...home.categories, ...home.decades].map((c) => `/category/${c.slug}`));
    urls.push(...home.popularSingers.map((a) => `/artist/${encodeURIComponent(a.name)}`));
    urls.push(...home.recentAlbums.map((a) => `/album/${a.id}`));
    urls.push(...home.charts.map((s) => `/song/${encodeURIComponent(s.id)}`));
  }
  return [...new Set(urls)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
