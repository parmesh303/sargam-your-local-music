import "server-only";
import { cacheLife } from "next/cache";
import type {
  AlbumDetails,
  ArtistProfile,
  CategoryFeed,
  Credits,
  HomeFeed,
  SearchFilters,
  SearchResponse,
  SongDetails,
} from "@/lib/types";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";
const INTERNAL_TOKEN = process.env.SARGAM_INTERNAL_TOKEN;

type Result<T> = { ok: true; data: T } | { ok: false; status: number };

async function get<T>(path: string): Promise<Result<T>> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1${path}`, {
      headers: INTERNAL_TOKEN ? { "X-Sargam-Internal": INTERNAL_TOKEN } : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: (await res.json()) as T };
  } catch (e) {
    console.error(`[api] ${path} failed:`, e instanceof Error ? e.message : e);
    return { ok: false, status: 503 };
  }
}

// Each cached function picks a short lifetime on failure so outages heal quickly.

export async function getHome(): Promise<HomeFeed | null> {
  "use cache";
  const r = await get<HomeFeed>("/home");
  if (r.ok) cacheLife("minutes");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}

export async function getCategory(slug: string): Promise<CategoryFeed | null> {
  "use cache";
  const r = await get<CategoryFeed>(`/categories/${encodeURIComponent(slug)}`);
  if (r.ok) cacheLife("hours");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}

export async function getSong(id: string): Promise<SongDetails | null> {
  "use cache";
  const r = await get<SongDetails>(`/songs/${encodeURIComponent(id)}`);
  if (r.ok) cacheLife("hours");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}

export async function getCredits(id: string): Promise<Credits | null> {
  "use cache";
  const r = await get<Credits>(`/songs/${encodeURIComponent(id)}/credits`);
  // Empty credits can fill in later (e.g. after the song's YouTube Music track is found), so retry soon.
  if (r.ok && (r.data.composers.length > 0 || r.data.lyricists.length > 0)) cacheLife("days");
  else cacheLife("minutes");
  return r.ok ? r.data : null;
}

export async function getArtist(name: string): Promise<ArtistProfile | null> {
  "use cache";
  const r = await get<ArtistProfile>(`/artists/${encodeURIComponent(name)}`);
  if (r.ok) cacheLife("hours");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}

export async function getAlbum(id: string): Promise<AlbumDetails | null> {
  "use cache";
  const r = await get<AlbumDetails>(`/albums/${encodeURIComponent(id)}`);
  if (r.ok) cacheLife("hours");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}

export function searchQueryString(q: string, filters: SearchFilters, page = 0, size = 20): string {
  const p = new URLSearchParams({ q, page: String(page), size: String(size) });
  for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
  return p.toString();
}

export async function searchSongs(q: string, filters: SearchFilters): Promise<SearchResponse | null> {
  "use cache";
  const r = await get<SearchResponse>(`/search?${searchQueryString(q, filters)}`);
  if (r.ok) cacheLife("minutes");
  else cacheLife("seconds");
  return r.ok ? r.data : null;
}
