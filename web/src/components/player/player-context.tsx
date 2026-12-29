"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { library } from "@/lib/library";
import { isKaraoke } from "@/lib/format";
import type { ProviderId, Song } from "@/lib/types";

export type Repeat = "off" | "all" | "one";

export interface ActiveSource {
  provider: ProviderId;
  id: string;
  url?: string;
  /** YouTube only: true when no YouTube Music track was found and a regular video is playing. */
  musicVideo?: boolean;
}

export interface EngineControls {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
}

interface State {
  queue: Song[];
  index: number;
  /** Bumped whenever the current track must (re)start, e.g. repeat-one. */
  nonce: number;
  playing: boolean;
  shuffle: boolean;
  repeat: Repeat;
  volume: number;
  muted: boolean;
  source: ActiveSource | null;
  /** Provider explicitly requested for the current track, if any. */
  prefer: ProviderId | null;
  status: "idle" | "loading" | "ready" | "error";
  expanded: boolean;
  queueOpen: boolean;
  /** Floating embed closed by the user; it must reopen before anything plays (provider visibility rules). */
  panelClosed: boolean;
}

type Action =
  | { type: "playQueue"; songs: Song[]; index: number; prefer?: ProviderId }
  | { type: "source"; source: ActiveSource | null }
  | { type: "status"; status: State["status"] }
  | { type: "playing"; value: boolean }
  | { type: "advance"; auto: boolean }
  | { type: "prev" }
  | { type: "jump"; index: number }
  | { type: "remove"; index: number }
  | { type: "enqueue"; song: Song; next: boolean }
  | { type: "shuffle" }
  | { type: "repeat" }
  | { type: "volume"; value: number }
  | { type: "mute" }
  | { type: "expanded"; value: boolean }
  | { type: "queueOpen"; value: boolean }
  | { type: "panelClosed"; value: boolean };

const initial: State = {
  queue: [],
  index: -1,
  nonce: 0,
  playing: false,
  shuffle: false,
  repeat: "off",
  volume: 0.8,
  muted: false,
  source: null,
  prefer: null,
  status: "idle",
  expanded: false,
  queueOpen: false,
  panelClosed: false,
};

function startTrack(s: State, index: number): State {
  return { ...s, index, nonce: s.nonce + 1, source: null, prefer: null, status: "loading", playing: false, panelClosed: false };
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "playQueue":
      return { ...startTrack({ ...s, queue: a.songs }, a.index), prefer: a.prefer ?? null };
    case "source":
      return { ...s, source: a.source, status: a.source ? "loading" : "error" };
    case "status":
      return { ...s, status: a.status };
    case "playing":
      if (s.playing === a.value) return s;
      return { ...s, playing: a.value, panelClosed: a.value ? false : s.panelClosed };
    case "advance": {
      if (s.queue.length === 0) return s;
      if (a.auto && s.repeat === "one") return startTrack(s, s.index);
      if (s.shuffle && s.queue.length > 1) {
        let i = s.index;
        while (i === s.index) i = Math.floor(Math.random() * s.queue.length);
        return startTrack(s, i);
      }
      if (s.index + 1 < s.queue.length) return startTrack(s, s.index + 1);
      return s.repeat === "all" ? startTrack(s, 0) : { ...s, playing: false };
    }
    case "prev":
      return s.index > 0 ? startTrack(s, s.index - 1) : startTrack(s, Math.max(s.index, 0));
    case "jump":
      return a.index >= 0 && a.index < s.queue.length ? startTrack(s, a.index) : s;
    case "remove": {
      if (a.index === s.index) return s;
      const queue = s.queue.filter((_, i) => i !== a.index);
      return { ...s, queue, index: a.index < s.index ? s.index - 1 : s.index };
    }
    case "enqueue": {
      if (s.index < 0) return startTrack({ ...s, queue: [a.song] }, 0);
      const queue = [...s.queue];
      queue.splice(a.next ? s.index + 1 : queue.length, 0, a.song);
      return { ...s, queue };
    }
    case "shuffle":
      return { ...s, shuffle: !s.shuffle };
    case "repeat":
      return { ...s, repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" };
    case "volume":
      return { ...s, volume: Math.min(1, Math.max(0, a.value)), muted: false };
    case "mute":
      return { ...s, muted: !s.muted };
    case "expanded":
      return { ...s, expanded: a.value, queueOpen: a.value ? s.queueOpen : false };
    case "queueOpen":
      return { ...s, queueOpen: a.value };
    case "panelClosed":
      return { ...s, panelClosed: a.value };
  }
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const DEFAULT_ORDER: ProviderId[] = ["youtube", "spotify", "itunes"];

// songId -> resolved YouTube upload (null = none found), shared across the session.
const resolvedYouTube = new Map<string, { id: string; artTrack: boolean } | null>();
// Found tracks are also kept across visits, since every lookup costs YouTube search quota.
const RESOLVED_KEY = "sargam.yt.resolved.v1";
const RESOLVED_MAX = 500;

function storedResolves(): Record<string, { id: string; artTrack: boolean }> {
  try {
    return JSON.parse(localStorage.getItem(RESOLVED_KEY) ?? "{}") as Record<string, { id: string; artTrack: boolean }>;
  } catch {
    return {};
  }
}

function storeResolve(songId: string, value: { id: string; artTrack: boolean }) {
  try {
    const all = { ...storedResolves(), [songId]: value };
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - RESOLVED_MAX))) delete all[k];
    localStorage.setItem(RESOLVED_KEY, JSON.stringify(all));
  } catch {
    // Storage full or unavailable; the in-memory cache still works.
  }
}

// Apple previews are AAC; some Chromium builds (e.g. Electron without proprietary codecs) can't decode them.
let aacSupported: boolean | null = null;
function canPlayAac(): boolean {
  aacSupported ??= typeof Audio !== "undefined" && new Audio().canPlayType('audio/mp4; codecs="mp4a.40.2"') !== "";
  return aacSupported;
}

async function resolveYouTube(song: Song): Promise<{ id: string; artTrack: boolean } | null> {
  if (resolvedYouTube.has(song.id)) return resolvedYouTube.get(song.id) ?? null;
  const stored = storedResolves()[song.id];
  if (stored && YT_ID.test(stored.id)) {
    resolvedYouTube.set(song.id, stored);
    return stored;
  }
  try {
    const params = new URLSearchParams({ title: song.title.slice(0, 150), artist: song.artists.slice(0, 2).join(", ").slice(0, 100) });
    if (song.album) params.set("album", song.album.slice(0, 150));
    const res = await fetch(`/api/v1/resolve/youtube?${params}`);
    if (res.ok) {
      const json = (await res.json()) as { providerId?: string; artTrack?: boolean };
      const found = json.providerId && YT_ID.test(json.providerId) ? { id: json.providerId, artTrack: Boolean(json.artTrack) } : null;
      resolvedYouTube.set(song.id, found);
      if (found) storeResolve(song.id, found);
      return found;
    }
    // Only a real "not found" is remembered; quota/network errors should be retried later.
    if (res.status === 404) resolvedYouTube.set(song.id, null);
  } catch {
    // Network error: try again next time.
  }
  return null;
}

/** YouTube Music audio track first; the regular video is only a fallback. Karaoke keeps its lyric video. */
async function chooseYouTube(song: Song): Promise<ActiveSource | null> {
  const src = song.sources.find((s) => s.provider === "youtube");
  const video = src && YT_ID.test(src.providerId) ? src.providerId : null;
  if (video && (src?.artTrack || isKaraoke(song))) return { provider: "youtube", id: video, musicVideo: !src?.artTrack };
  const resolved = await resolveYouTube(song);
  if (resolved?.artTrack) return { provider: "youtube", id: resolved.id };
  if (video) return { provider: "youtube", id: video, musicVideo: true };
  return resolved ? { provider: "youtube", id: resolved.id, musicVideo: true } : null;
}

async function chooseSource(song: Song, prefer?: ProviderId, exclude: ProviderId[] = []): Promise<ActiveSource | null> {
  const order = prefer ? [prefer, ...DEFAULT_ORDER.filter((p) => p !== prefer)] : DEFAULT_ORDER;
  for (const p of order) {
    if (exclude.includes(p)) continue;
    const src = song.sources.find((s) => s.provider === p);
    if (p === "youtube") {
      const yt = await chooseYouTube(song);
      if (yt) return yt;
    } else if (p === "spotify" && src && SPOTIFY_ID.test(src.providerId)) {
      return { provider: "spotify", id: src.providerId };
    } else if (p === "itunes" && src?.previewUrl?.startsWith("https://") && canPlayAac()) {
      return { provider: "itunes", id: src.providerId, url: src.previewUrl };
    }
  }
  return null;
}

/** Providers the user can switch to for a song (YouTube is offered unless we already know it has no video). */
export function availableProviders(song: Song | null): ProviderId[] {
  if (!song) return [];
  return DEFAULT_ORDER.filter((p) => {
    const src = song.sources.find((s) => s.provider === p);
    if (p === "youtube") return Boolean(src) || resolvedYouTube.get(song.id) !== null;
    if (p === "itunes") return Boolean(src?.previewUrl) && canPlayAac();
    return Boolean(src);
  });
}

export const CAPABILITIES: Record<ProviderId, { seek: boolean; volume: boolean; preview: boolean }> = {
  youtube: { seek: true, volume: true, preview: false },
  spotify: { seek: true, volume: false, preview: false },
  itunes: { seek: true, volume: true, preview: true },
};

interface PlayerApi {
  state: State;
  current: Song | null;
  playSongs(songs: Song[], index: number, prefer?: ProviderId): void;
  addToQueue(song: Song, next?: boolean): void;
  toggle(): void;
  next(): void;
  prev(): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
  toggleMute(): void;
  toggleShuffle(): void;
  cycleRepeat(): void;
  jump(index: number): void;
  removeAt(index: number): void;
  switchProvider(provider: ProviderId): void;
  setExpanded(value: boolean): void;
  setQueueOpen(value: boolean): void;
  closePanel(): void;
}

/** Internal hooks used by the media engines. */
interface EngineBridge {
  register(controls: EngineControls | null): void;
  reportPlaying(value: boolean): void;
  reportProgress(position: number, duration: number): void;
  reportReady(): void;
  reportEnded(): void;
  reportError(): void;
}

interface Progress {
  position: number;
  duration: number;
}

const PlayerContext = createContext<PlayerApi | null>(null);
const ProgressContext = createContext<Progress>({ position: 0, duration: 0 });
const BridgeContext = createContext<EngineBridge | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [progress, setProgress] = useReducer(
    (p: Progress, n: Progress) => (Math.abs(p.position - n.position) < 0.25 && p.duration === n.duration ? p : n),
    { position: 0, duration: 0 },
  );
  const engine = useRef<EngineControls | null>(null);
  const stateRef = useRef(state);
  const progressRef = useRef(progress);
  const failedRef = useRef<ProviderId[]>([]);

  useEffect(() => {
    stateRef.current = state;
    progressRef.current = progress;
  });

  const current = state.queue[state.index] ?? null;

  // Pick a playback source whenever a new track starts.
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    failedRef.current = [];
    chooseSource(current, state.prefer ?? undefined).then((source) => {
      if (!cancelled) dispatch({ type: "source", source });
    });
    library.addRecent(current);
    return () => {
      cancelled = true;
    };
  }, [current, state.nonce, state.prefer]);

  const bridge = useMemo<EngineBridge>(
    () => ({
      register: (c) => {
        engine.current = c;
      },
      reportPlaying: (value) => dispatch({ type: "playing", value }),
      reportProgress: (position, duration) => setProgress({ position, duration }),
      reportReady: () => dispatch({ type: "status", status: "ready" }),
      reportEnded: () => dispatch({ type: "advance", auto: true }),
      reportError: () => {
        // Fall back to the next provider for this song (e.g. video blocked from embedding).
        const s = stateRef.current;
        const song = s.queue[s.index];
        if (!song || !s.source) return dispatch({ type: "status", status: "error" });
        failedRef.current = [...failedRef.current, s.source.provider];
        chooseSource(song, undefined, failedRef.current).then((source) => dispatch({ type: "source", source }));
      },
    }),
    [],
  );

  const api = useMemo<PlayerApi>(
    () => ({
      state,
      current,
      playSongs: (songs, index, prefer) => dispatch({ type: "playQueue", songs, index, prefer }),
      addToQueue: (song, next = false) => dispatch({ type: "enqueue", song, next }),
      toggle: () => {
        if (stateRef.current.playing) return engine.current?.pause();
        dispatch({ type: "panelClosed", value: false });
        engine.current?.play();
      },
      next: () => dispatch({ type: "advance", auto: false }),
      prev: () => {
        if (progressRef.current.position > 3) engine.current?.seek(0);
        else dispatch({ type: "prev" });
      },
      seek: (seconds) => engine.current?.seek(seconds),
      setVolume: (value) => dispatch({ type: "volume", value }),
      toggleMute: () => dispatch({ type: "mute" }),
      toggleShuffle: () => dispatch({ type: "shuffle" }),
      cycleRepeat: () => dispatch({ type: "repeat" }),
      jump: (index) => dispatch({ type: "jump", index }),
      removeAt: (index) => dispatch({ type: "remove", index }),
      switchProvider: (provider) => {
        const song = stateRef.current.queue[stateRef.current.index];
        if (!song) return;
        dispatch({ type: "status", status: "loading" });
        chooseSource(song, provider).then((source) => dispatch({ type: "source", source }));
      },
      setExpanded: (value) => dispatch({ type: "expanded", value }),
      setQueueOpen: (value) => dispatch({ type: "queueOpen", value }),
      closePanel: () => {
        engine.current?.pause();
        dispatch({ type: "panelClosed", value: true });
      },
    }),
    [state, current],
  );

  return (
    <PlayerContext.Provider value={api}>
      <ProgressContext.Provider value={progress}>
        <BridgeContext.Provider value={bridge}>{children}</BridgeContext.Provider>
      </ProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside <PlayerProvider>");
  return ctx;
}

export const useProgress = () => useContext(ProgressContext);

export function useEngineBridge(): EngineBridge {
  const ctx = useContext(BridgeContext);
  if (!ctx) throw new Error("useEngineBridge must be used inside <PlayerProvider>");
  return ctx;
}
