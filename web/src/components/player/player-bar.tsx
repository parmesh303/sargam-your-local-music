"use client";

import Image from "next/image";
import Link from "next/link";
import { CAPABILITIES, usePlayer, useProgress } from "@/components/player/player-context";
import { LikeButton } from "@/components/song-actions";
import {
  ChevronUpIcon,
  MusicIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  Spinner,
  VolumeIcon,
} from "@/components/ui/icons";
import { PROVIDERS, artistsLine, formatSeconds, songHref, ytMusicSearchUrl } from "@/lib/format";

export function SeekBar({ className = "" }: { className?: string }) {
  const { state, seek } = usePlayer();
  const { position, duration } = useProgress();
  const canSeek = state.source ? CAPABILITIES[state.source.provider].seek : false;
  const pct = duration > 0 ? Math.min(100, (position / duration) * 100) : 0;
  return (
    <div className={`flex items-center gap-2 text-[11px] text-white/50 tabular-nums ${className}`}>
      <span className="w-10 text-right">{formatSeconds(position)}</span>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={1}
        value={Math.min(position, duration || 0)}
        disabled={!canSeek || !duration}
        onChange={(e) => seek(Number(e.target.value))}
        className="range h-1 flex-1"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
        aria-label="Seek"
        aria-valuetext={`${formatSeconds(position)} of ${formatSeconds(duration)}`}
      />
      <span className="w-10">{formatSeconds(duration)}</span>
    </div>
  );
}

export function VolumeControl({ className = "" }: { className?: string }) {
  const { state, setVolume, toggleMute } = usePlayer();
  const supported = state.source ? CAPABILITIES[state.source.provider].volume : true;
  const value = state.muted ? 0 : state.volume;
  return (
    <div className={`flex items-center gap-2 ${className}`} title={supported ? undefined : "Use the Spotify player's own volume"}>
      <button onClick={toggleMute} disabled={!supported} className="text-white/70 hover:text-white disabled:opacity-30" aria-label={state.muted ? "Unmute" : "Mute"}>
        <VolumeIcon muted={value === 0} size={18} />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        disabled={!supported}
        onChange={(e) => setVolume(Number(e.target.value))}
        className="range h-1 w-24"
        style={{ "--pct": `${value * 100}%` } as React.CSSProperties}
        aria-label="Volume"
      />
    </div>
  );
}

export function TransportControls({ size = "md" }: { size?: "md" | "lg" }) {
  const { state, current, toggle, next, prev, toggleShuffle, cycleRepeat } = usePlayer();
  const big = size === "lg";
  const loading = state.status === "loading" && Boolean(current);
  const toggleCls = (on: boolean) => `transition ${on ? "text-brand" : "text-white/60 hover:text-white"}`;
  return (
    <div className={`flex items-center ${big ? "gap-7" : "gap-4"}`}>
      <button onClick={toggleShuffle} className={toggleCls(state.shuffle)} aria-label="Shuffle" aria-pressed={state.shuffle}>
        <ShuffleIcon size={big ? 22 : 18} />
      </button>
      <button onClick={prev} disabled={!current} className="text-white/80 hover:text-white disabled:opacity-30" aria-label="Previous">
        <PrevIcon size={big ? 28 : 20} />
      </button>
      <button
        onClick={toggle}
        disabled={!current || state.status === "error"}
        className={`grid place-items-center rounded-full bg-brand text-white shadow-lg shadow-brand/30 transition hover:scale-105 disabled:opacity-40 ${big ? "size-16" : "size-10"}`}
        aria-label={state.playing ? "Pause" : "Play"}
      >
        {loading ? <Spinner size={big ? 28 : 18} /> : state.playing ? <PauseIcon size={big ? 28 : 18} /> : <PlayIcon size={big ? 28 : 18} />}
      </button>
      <button onClick={next} disabled={!current} className="text-white/80 hover:text-white disabled:opacity-30" aria-label="Next">
        <NextIcon size={big ? 28 : 20} />
      </button>
      <button onClick={cycleRepeat} className={toggleCls(state.repeat !== "off")} aria-label={`Repeat: ${state.repeat}`}>
        <RepeatIcon one={state.repeat === "one"} size={big ? 22 : 18} />
      </button>
    </div>
  );
}

export function SourceBadge({ provider }: { provider: keyof typeof PROVIDERS }) {
  const p = PROVIDERS[provider];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${p.badge}`}>
      {p.label}
    </span>
  );
}

export function PlayerBar() {
  const { state, current, setExpanded, setQueueOpen } = usePlayer();
  if (!current) return null;
  const src = state.source;

  return (
    <footer className="fixed inset-x-0 bottom-14 z-50 h-20 border-t border-white/10 bg-surface-1/95 backdrop-blur md:bottom-0" aria-label="Music player">
      <div className="mx-auto grid h-full max-w-[1800px] grid-cols-[1fr_auto] items-center gap-3 px-3 md:grid-cols-[1fr_minmax(0,1.6fr)_1fr] md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setExpanded(true)} className="relative size-12 shrink-0 overflow-hidden rounded-md bg-surface-3" aria-label="Open full-screen player">
            {current.artworkUrl ? <Image src={current.artworkUrl} alt="" fill sizes="48px" className="object-cover" /> : <MusicIcon className="m-auto mt-3 text-white/30" />}
          </button>
          <div className="min-w-0">
            <Link href={songHref(current)} className="block truncate text-sm font-semibold hover:underline">
              {current.title}
            </Link>
            <p className="truncate text-xs text-white/55">{artistsLine(current)}</p>
            <p className="mt-0.5 hidden items-center gap-1.5 text-[10px] text-white/40 sm:flex">
              {src ? (
                <>
                  <SourceBadge provider={src.provider} /> {src.musicVideo ? "Music video (not on YouTube Music)" : PROVIDERS[src.provider].note}
                </>
              ) : state.status === "error" ? (
                <a href={ytMusicSearchUrl(current)} target="_blank" rel="noopener noreferrer" className="text-red-300 hover:underline">
                  Couldn&apos;t load here – play on YouTube Music ↗
                </a>
              ) : (
                "Finding a player…"
              )}
            </p>
          </div>
          <LikeButton song={current} className="hidden sm:block" />
        </div>

        <div className="flex flex-col items-center gap-1">
          <TransportControls />
          <SeekBar className="hidden w-full max-w-xl md:flex" />
        </div>

        <div className="hidden items-center justify-end gap-4 md:flex">
          <VolumeControl />
          <button onClick={() => { setExpanded(true); setQueueOpen(true); }} className="text-white/60 hover:text-white" aria-label="Show queue">
            <QueueIcon size={18} />
          </button>
          <button onClick={() => setExpanded(true)} className="text-white/60 hover:text-white" aria-label="Open full-screen player">
            <ChevronUpIcon />
          </button>
        </div>
      </div>
    </footer>
  );
}
