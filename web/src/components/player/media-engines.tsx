"use client";

import { useEffect, useRef, useState } from "react";
import { useEngineBridge, usePlayer, type ActiveSource } from "@/components/player/player-context";
import { isKaraoke } from "@/lib/format";

/* ---------- Minimal typings for the official embed APIs ---------- */

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  loadVideoById(id: string): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
}
interface SpotifyController {
  loadUri(uri: string): void;
  play(): void;
  resume(): void;
  pause(): void;
  seek(seconds: number): void;
  destroy(): void;
  addListener(event: string, cb: (e: { data: Record<string, number | boolean> }) => void): void;
}
interface SpotifyIFrameAPI {
  createController(el: HTMLElement, opts: Record<string, unknown>, cb: (c: SpotifyController) => void): void;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
  }
}

let ytApi: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytApi ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return ytApi;
}

let spotifyApi: Promise<SpotifyIFrameAPI> | null = null;
function loadSpotifyApi(): Promise<SpotifyIFrameAPI> {
  spotifyApi ??= new Promise((resolve) => {
    window.onSpotifyIframeApiReady = (api) => resolve(api);
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    document.head.appendChild(s);
  });
  return spotifyApi;
}

/* ---------- Engines ---------- */

function useVolume(): number {
  const { state } = usePlayer();
  return state.muted ? 0 : state.volume;
}

function YouTubeEngine({ source }: { source: ActiveSource | null }) {
  const bridge = useEngineBridge();
  const volume = useVolume();
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const volumeRef = useRef(volume);
  const active = source?.provider === "youtube";

  useEffect(() => {
    volumeRef.current = volume;
    if (active && readyRef.current) playerRef.current?.setVolume(Math.round(volume * 100));
  }, [volume, active]);

  useEffect(() => {
    if (!active || !source) {
      if (readyRef.current) playerRef.current?.pauseVideo();
      return;
    }
    let cancelled = false;
    const register = (p: YTPlayer) =>
      bridge.register({
        play: () => p.playVideo(),
        pause: () => p.pauseVideo(),
        seek: (s) => p.seekTo(s, true),
        setVolume: (v) => p.setVolume(Math.round(v * 100)),
      });

    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      if (playerRef.current) {
        if (readyRef.current) {
          playerRef.current.loadVideoById(source.id);
          register(playerRef.current);
        } else {
          pendingRef.current = source.id;
        }
        return;
      }
      const el = document.createElement("div");
      hostRef.current.appendChild(el);
      playerRef.current = new YT.Player(el, {
        width: "100%",
        height: "100%",
        videoId: source.id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 0, iv_load_policy: 3, fs: 0 },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            readyRef.current = true;
            e.target.setVolume(Math.round(volumeRef.current * 100));
            if (pendingRef.current) {
              e.target.loadVideoById(pendingRef.current);
              pendingRef.current = null;
            } else {
              e.target.playVideo();
            }
            register(e.target);
            bridge.reportReady();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) {
              bridge.reportReady();
              bridge.reportPlaying(true);
            } else if (e.data === 2) bridge.reportPlaying(false);
            else if (e.data === 0) {
              bridge.reportPlaying(false);
              bridge.reportEnded();
            }
          },
          onError: () => bridge.reportError(),
        },
      });
    });

    const timer = setInterval(() => {
      const p = playerRef.current;
      if (p && readyRef.current) bridge.reportProgress(p.getCurrentTime() ?? 0, p.getDuration() ?? 0);
    }, 500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active, source, bridge]);

  useEffect(() => () => playerRef.current?.destroy(), []);

  return <div ref={hostRef} className="size-full [&>iframe]:size-full" />;
}

function SpotifyEngine({ source }: { source: ActiveSource | null }) {
  const bridge = useEngineBridge();
  const hostRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<SpotifyController | null>(null);
  const lastRef = useRef({ position: 0, duration: 0, playing: false });
  const active = source?.provider === "spotify";

  useEffect(() => {
    if (!active || !source) {
      ctrlRef.current?.pause();
      return;
    }
    let cancelled = false;
    const uri = `spotify:track:${source.id}`;
    const register = (c: SpotifyController) =>
      bridge.register({ play: () => c.resume(), pause: () => c.pause(), seek: (s) => c.seek(s), setVolume: () => {} });

    loadSpotifyApi().then((api) => {
      if (cancelled || !hostRef.current) return;
      if (ctrlRef.current) {
        ctrlRef.current.loadUri(uri);
        ctrlRef.current.play();
        register(ctrlRef.current);
        return;
      }
      const el = document.createElement("div");
      hostRef.current.appendChild(el);
      api.createController(el, { uri, width: "100%", height: "100%" }, (c) => {
        ctrlRef.current = c;
        register(c);
        c.addListener("ready", () => {
          bridge.reportReady();
          c.play();
        });
        c.addListener("playback_update", (e) => {
          const paused = Boolean(e.data.isPaused);
          const position = Number(e.data.position ?? 0) / 1000;
          const duration = Number(e.data.duration ?? 0) / 1000;
          const last = lastRef.current;
          // The embed has no "ended" event: detect a pause right at the end of the track.
          if (paused && last.playing && duration > 0 && last.position >= duration - 2) bridge.reportEnded();
          lastRef.current = { position, duration, playing: !paused };
          bridge.reportPlaying(!paused);
          bridge.reportProgress(position, duration);
        });
      });
    });
    return () => {
      cancelled = true;
    };
  }, [active, source, bridge]);

  useEffect(() => () => ctrlRef.current?.destroy(), []);

  return <div ref={hostRef} className="size-full [&_iframe]:size-full" />;
}

function AudioEngine({ source }: { source: ActiveSource }) {
  const bridge = useEngineBridge();
  const volume = useVolume();
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    bridge.register({
      play: () => void a.play().catch(() => bridge.reportPlaying(false)),
      pause: () => a.pause(),
      seek: (s) => {
        a.currentTime = s;
      },
      setVolume: (v) => {
        a.volume = v;
      },
    });
    a.play().catch(() => bridge.reportPlaying(false));
  }, [source, bridge]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  return (
    <audio
      ref={audioRef}
      src={source.url}
      preload="auto"
      onCanPlay={bridge.reportReady}
      onPlay={() => bridge.reportPlaying(true)}
      onPause={() => bridge.reportPlaying(false)}
      onEnded={bridge.reportEnded}
      onError={bridge.reportError}
      onTimeUpdate={(e) => bridge.reportProgress(e.currentTarget.currentTime, e.currentTarget.duration || 30)}
    />
  );
}

/* ---------- Dragging the docked player ---------- */

type Offset = { x: number; y: number };
const EDGE = 8;
const HANDLE_SPACE = 36;

function readOffset(key: string): Offset {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as Offset | null;
    return v && Number.isFinite(v.x) && Number.isFinite(v.y) ? v : { x: 0, y: 0 };
  } catch {
    return { x: 0, y: 0 };
  }
}

/** Keeps the panel fully on screen given its current rect (which already includes `offset`). */
function clampOffset(next: Offset, offset: Offset, rect: DOMRect): Offset {
  const left0 = rect.left - offset.x;
  const top0 = rect.top - offset.y;
  return {
    x: Math.min(Math.max(next.x, EDGE - left0), window.innerWidth - EDGE - rect.width - left0),
    y: Math.min(Math.max(next.y, HANDLE_SPACE - top0), window.innerHeight - EDGE - rect.height - top0),
  };
}

function useDraggable(storageKey: string, enabled: boolean) {
  const [offset, setOffset] = useState<Offset>(() => readOffset(storageKey));
  const [dragging, setDragging] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; start: Offset; rect: DOMRect } | null>(null);

  const save = (o: Offset) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(o));
    } catch {
      // Storage unavailable; position just won't persist.
    }
  };

  // Pull the panel back on screen after window resizes.
  useEffect(() => {
    if (!enabled) return;
    const onResize = () => {
      const rect = panelRef.current?.getBoundingClientRect();
      if (rect) setOffset((o) => clampOffset(o, o, rect));
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [enabled]);

  const moveBy = (dx: number, dy: number) => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const next = clampOffset({ x: offset.x + dx, y: offset.y + dy }, offset, rect);
    setOffset(next);
    save(next);
  };

  const handleProps = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      const rect = panelRef.current?.getBoundingClientRect();
      if (!rect) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { px: e.clientX, py: e.clientY, start: offset, rect };
      setDragging(true);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d) return;
      setOffset(clampOffset({ x: d.start.x + e.clientX - d.px, y: d.start.y + e.clientY - d.py }, d.start, d.rect));
    },
    onPointerUp: () => {
      if (!drag.current) return;
      drag.current = null;
      setDragging(false);
      setOffset((o) => {
        save(o);
        return o;
      });
    },
    onDoubleClick: () => {
      setOffset({ x: 0, y: 0 });
      save({ x: 0, y: 0 });
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      const step = e.shiftKey ? 80 : 24;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
      };
      const m = moves[e.key];
      if (m) {
        e.preventDefault();
        moveBy(m[0], m[1]);
      }
    },
  };

  const style = enabled ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` } : undefined;
  return { panelRef, handleProps, dragging, style };
}

function DragHandle({ props, dragging, onClose }: {
  props: ReturnType<typeof useDraggable>["handleProps"];
  dragging: boolean;
  onClose: () => void;
}) {
  const pill = "flex h-6 items-center rounded-full bg-surface-3/95 text-[10px] font-semibold text-white/70 shadow-lg ring-1 ring-white/10 hover:text-white";
  return (
    <div className="absolute -top-7 left-1/2 flex -translate-x-1/2 items-center gap-1">
      <button
        type="button"
        {...props}
        className={`${pill} touch-none gap-1.5 px-3 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        aria-label="Move player. Drag, or use arrow keys. Double-click to reset position."
        title="Drag to move · double-click to reset"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" />))}
        </svg>
        Move
      </button>
      <button
        type="button"
        onClick={onClose}
        className={`${pill} w-6 justify-center`}
        aria-label="Close player (pauses the song; press play to bring it back)"
        title="Close · pauses the song (press play to reopen)"
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/* ---------- Host: keeps embeds mounted and repositions them (moving an iframe would reload it) ---------- */

export function MediaEngines() {
  const { state, current, closePanel } = usePlayer();
  const { source, expanded, queueOpen } = state;
  const provider = source?.provider;
  const video = isKaraoke(current);

  // Embedded players must stay visible while playing, so closing pauses; Play or a new song reopens it.
  const close = closePanel;
  const hideDocked = state.panelClosed && !expanded;
  const { panelRef: ytRef, handleProps: ytHandle, dragging: ytDragging, style: ytStyle } =
    useDraggable("sargam.player.yt", provider === "youtube" && !expanded);
  const { panelRef: spRef, handleProps: spHandle, dragging: spDragging, style: spStyle } =
    useDraggable("sargam.player.spotify", provider === "spotify" && !expanded);

  const base = "fixed z-40 rounded-xl bg-black shadow-2xl ring-1 ring-white/10";
  const motion = (dragging: boolean) => (dragging ? "transition-none" : "transition-all duration-300");
  const docked = "right-3 bottom-[8.75rem] md:bottom-[5.75rem]";
  const centered = `left-1/2 top-20 z-[70] -translate-x-1/2 ${queueOpen ? "lg:left-[calc((100vw-24rem)/2)]" : ""}`;
  const hidden = "pointer-events-none fixed -left-[9999px] top-0 size-px opacity-0";

  // YouTube's terms require a visible player of at least 200x200px; music uses a compact square "cover" tile.
  const ytSize = video
    ? expanded
      ? `aspect-video w-[min(92vw,720px)] ${queueOpen ? "lg:w-[min(calc(92vw-24rem),720px)]" : ""}`
      : "aspect-video w-[min(356px,calc(100vw-1.5rem))]"
    : expanded
      ? "aspect-square w-[min(80vw,360px)]"
      : "size-[200px]";
  const ytClass = provider === "youtube" && !hideDocked ? `${base} ${motion(ytDragging)} ${ytSize} ${expanded ? centered : docked}` : hidden;
  const spClass =
    provider === "spotify" && !hideDocked
      ? `${base} ${motion(spDragging)} ${expanded ? `${centered} h-[152px] w-[min(92vw,720px)]` : `${docked} h-20 w-[min(356px,calc(100vw-1.5rem))]`}`
      : hidden;

  return (
    <>
      <div ref={ytRef} className={ytClass} style={ytStyle} aria-label="YouTube Music player">
        {provider === "youtube" && !expanded && !hideDocked && <DragHandle props={ytHandle} dragging={ytDragging} onClose={close} />}
        <div className="size-full overflow-hidden rounded-xl">
          <YouTubeEngine source={source} />
        </div>
        {/* Keeps pointer events away from the iframe while dragging. */}
        {ytDragging && <div className="absolute inset-0 cursor-grabbing" />}
      </div>
      <div ref={spRef} className={spClass} style={spStyle} aria-label="Spotify player">
        {provider === "spotify" && !expanded && !hideDocked && <DragHandle props={spHandle} dragging={spDragging} onClose={close} />}
        <div className="size-full overflow-hidden rounded-xl">
          <SpotifyEngine source={source} />
        </div>
        {spDragging && <div className="absolute inset-0 cursor-grabbing" />}
      </div>
      {provider === "itunes" && source && <AudioEngine key={`${source.url}-${state.nonce}`} source={source} />}
    </>
  );
}
