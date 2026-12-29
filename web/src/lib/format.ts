import type { ProviderId, Song } from "@/lib/types";

export function formatDuration(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms)) return "--:--";
  return formatSeconds(ms / 1000);
}

export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export function formatCount(n?: number): string | null {
  if (!n) return null;
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export const PROVIDERS: Record<ProviderId, { label: string; badge: string; note: string }> = {
  youtube: { label: "YouTube Music", badge: "bg-red-500/15 text-red-300 ring-red-500/30", note: "Full song" },
  spotify: { label: "Spotify", badge: "bg-green-500/15 text-green-300 ring-green-500/30", note: "Spotify player" },
  itunes: { label: "Apple Music", badge: "bg-pink-500/15 text-pink-300 ring-pink-500/30", note: "30s preview" },
};

export const artistsLine = (song: Pick<Song, "artists">) => song.artists.join(", ");

export const songHref = (song: Pick<Song, "id">) => `/song/${encodeURIComponent(song.id)}`;

export const ytMusicSearchUrl = (song: Pick<Song, "title" | "artists">) =>
  `https://music.youtube.com/search?q=${encodeURIComponent(`${song.title} ${song.artists[0] ?? ""}`.trim())}`;
/** Karaoke needs on-screen lyrics, so only these songs use the video layout. */
export const isKaraoke = (song: Pick<Song, "genre"> | null | undefined) => song?.genre === "Karaoke";
export const artistHref = (name: string) => `/artist/${encodeURIComponent(name)}`;
export const albumHref = (id: string) => `/album/${encodeURIComponent(id)}`;
