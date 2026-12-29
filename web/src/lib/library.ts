"use client";

import { useSyncExternalStore } from "react";
import type { Artist, Playlist, Song } from "@/lib/types";

// Everything personal lives in this browser only; there are no accounts or server-side user data.
const KEY = "sargam.library.v1";
// Pre-rename storage key; migrated once so existing users keep their library.
const LEGACY_KEY = "bmh.library.v1";
const MAX_RECENT = 50;

interface LibraryState {
  favorites: Song[];
  recent: Song[];
  playlists: Playlist[];
  artists: Artist[];
}

const EMPTY: LibraryState = { favorites: [], recent: [], playlists: [], artists: [] };
const listeners = new Set<() => void>();
let cache: LibraryState | null = null;

function read(): LibraryState {
  if (cache) return cache;
  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy !== null && localStorage.getItem(KEY) === null) localStorage.setItem(KEY, legacy);
    if (legacy !== null) localStorage.removeItem(LEGACY_KEY);
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LibraryState> | null;
    cache = {
      favorites: Array.isArray(parsed?.favorites) ? parsed.favorites : [],
      recent: Array.isArray(parsed?.recent) ? parsed.recent : [],
      playlists: Array.isArray(parsed?.playlists) ? parsed.playlists : [],
      artists: Array.isArray(parsed?.artists) ? parsed.artists : [],
    };
  } catch {
    cache = { ...EMPTY };
  }
  return cache;
}

function write(next: LibraryState) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or disabled (private mode); keep in-memory state.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLibrary(): LibraryState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useIsFavorite(songId: string): boolean {
  return useLibrary().favorites.some((s) => s.id === songId);
}

const sameArtist = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function useIsFavoriteArtist(name: string): boolean {
  return useLibrary().artists.some((a) => sameArtist(a.name, name));
}

const noop = () => () => {};
/** False during SSR/hydration so pages don't flash "empty library". */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

const slim = (s: Song): Song => ({ ...s, score: undefined });
const cleanName = (name: string, fallback: string) => name.trim().slice(0, 80) || fallback;

export const library = {
  toggleFavorite(song: Song) {
    const s = read();
    const exists = s.favorites.some((f) => f.id === song.id);
    write({ ...s, favorites: exists ? s.favorites.filter((f) => f.id !== song.id) : [slim(song), ...s.favorites] });
  },

  addRecent(song: Song) {
    const s = read();
    write({ ...s, recent: [slim(song), ...s.recent.filter((r) => r.id !== song.id)].slice(0, MAX_RECENT) });
  },

  toggleFavoriteArtist(artist: Artist) {
    const s = read();
    const exists = s.artists.some((a) => sameArtist(a.name, artist.name));
    write({
      ...s,
      artists: exists
        ? s.artists.filter((a) => !sameArtist(a.name, artist.name))
        : [{ name: artist.name.slice(0, 100), imageUrl: artist.imageUrl, fans: artist.fans }, ...s.artists],
    });
  },

  clearRecent() {
    write({ ...read(), recent: [] });
  },

  createPlaylist(name: string, first?: Song): string {
    const s = read();
    const id = crypto.randomUUID();
    const playlist: Playlist = { id, name: cleanName(name, "My playlist"), createdAt: Date.now(), songs: first ? [slim(first)] : [] };
    write({ ...s, playlists: [...s.playlists, playlist] });
    return id;
  },

  renamePlaylist(id: string, name: string) {
    const s = read();
    write({ ...s, playlists: s.playlists.map((p) => (p.id === id ? { ...p, name: cleanName(name, p.name) } : p)) });
  },

  deletePlaylist(id: string) {
    const s = read();
    write({ ...s, playlists: s.playlists.filter((p) => p.id !== id) });
  },

  addToPlaylist(id: string, song: Song) {
    const s = read();
    write({
      ...s,
      playlists: s.playlists.map((p) =>
        p.id === id && !p.songs.some((x) => x.id === song.id) ? { ...p, songs: [...p.songs, slim(song)] } : p,
      ),
    });
  },

  removeFromPlaylist(id: string, songId: string) {
    const s = read();
    write({
      ...s,
      playlists: s.playlists.map((p) => (p.id === id ? { ...p, songs: p.songs.filter((x) => x.id !== songId) } : p)),
    });
  },
};
