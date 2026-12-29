"use client";

import Image from "next/image";
import Link from "next/link";
import { usePlayer } from "@/components/player/player-context";
import { SourceBadge } from "@/components/player/player-bar";
import { LikeButton, SongMenu } from "@/components/song-actions";
import { MusicIcon, PauseIcon, PlayIcon, TrashIcon } from "@/components/ui/icons";
import { albumHref, artistHref, artistsLine, formatDuration, songHref } from "@/lib/format";
import type { Song } from "@/lib/types";

function useSongPlayback(songs: Song[], index: number) {
  const { current, state, playSongs, toggle } = usePlayer();
  const active = current?.id === songs[index]?.id;
  return {
    active,
    playing: active && state.playing,
    onPlay: () => (active ? toggle() : playSongs(songs, index)),
  };
}

export function Artwork({ src, alt = "", className = "", sizes = "200px", rounded = "rounded-lg" }: {
  src?: string; alt?: string; className?: string; sizes?: string; rounded?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-surface-3 ${rounded} ${className}`}>
      {src ? <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" /> : <MusicIcon className="absolute inset-0 m-auto text-white/25" size={28} />}
    </div>
  );
}

function PlayButton({ playing, onClick, label, className = "" }: { playing: boolean; onClick: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={`grid place-items-center rounded-full bg-brand text-white shadow-lg shadow-black/40 transition hover:scale-105 ${className}`}
      aria-label={playing ? `Pause ${label}` : `Play ${label}`}
    >
      {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
    </button>
  );
}

/** Large hero card used for "Trending Hits", modelled on the design mock. */
export function TrendingCard({ songs, index, rank }: { songs: Song[]; index: number; rank: number }) {
  const song = songs[index];
  const { active, playing, onPlay } = useSongPlayback(songs, index);
  return (
    <div className={`group relative aspect-[4/5] w-56 shrink-0 snap-start overflow-hidden rounded-2xl bg-surface-3 ring-2 transition sm:w-60 ${active ? "ring-brand" : "ring-transparent hover:ring-white/20"}`}>
      {song.artworkUrl && <Image src={song.artworkUrl} alt="" fill sizes="240px" className="object-cover transition duration-500 group-hover:scale-105" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/10" />
      <Link href={songHref(song)} className="absolute inset-0" aria-label={`${song.title} by ${artistsLine(song)}`} />
      <div className="absolute left-3 top-3 grid size-9 place-items-center rounded-full bg-white/90">
        <LikeButton song={song} className="!text-brand" />
      </div>
      <p className="pointer-events-none absolute right-2 top-4 max-h-[70%] truncate text-sm font-bold text-white/90 [writing-mode:vertical-rl]">{song.artists[0]}</p>
      <div className="pointer-events-none absolute inset-x-3 bottom-3">
        <p className="text-xs font-semibold text-brand">#{rank} in India</p>
        <p className="line-clamp-2 text-2xl font-semibold leading-tight">{song.title}</p>
        <div className="mt-2 flex items-center justify-between">
          <p className="truncate text-xs text-white/70">{song.album}</p>
          <PlayButton playing={playing} onClick={onPlay} label={song.title} className="pointer-events-auto size-10 shrink-0" />
        </div>
      </div>
    </div>
  );
}

export function SongCard({ songs, index }: { songs: Song[]; index: number }) {
  const song = songs[index];
  const { active, playing, onPlay } = useSongPlayback(songs, index);
  return (
    <div className="group relative w-40 shrink-0 snap-start rounded-xl p-2 transition hover:bg-white/5 sm:w-44">
      <div className="relative">
        <Artwork src={song.artworkUrl} className="aspect-square w-full" sizes="176px" />
        <PlayButton
          playing={playing}
          onClick={onPlay}
          label={song.title}
          className={`absolute bottom-2 right-2 size-10 ${active ? "" : "translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 focus:opacity-100"}`}
        />
      </div>
      <Link href={songHref(song)} className={`mt-2 block truncate text-sm font-semibold hover:underline ${active ? "text-brand" : ""}`}>
        {song.title}
      </Link>
      <p className="truncate text-xs text-white/55">{artistsLine(song)}</p>
    </div>
  );
}

/** Compact numbered list, like the "Charts" card in the design. */
export function ChartList({ songs, limit = 5 }: { songs: Song[]; limit?: number }) {
  return (
    <ol className="space-y-1">
      {songs.slice(0, limit).map((s, i) => (
        <ChartRow key={s.id} songs={songs} index={i} />
      ))}
    </ol>
  );
}

function ChartRow({ songs, index }: { songs: Song[]; index: number }) {
  const song = songs[index];
  const { active, onPlay } = useSongPlayback(songs, index);
  return (
    <li>
      <button onClick={onPlay} className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5 ${active ? "bg-white/5" : ""}`}>
        <span className="w-5 text-xs font-semibold text-white/40 tabular-nums">{String(index + 1).padStart(2, "0")}</span>
        <Artwork src={song.artworkUrl} className="size-9 shrink-0" rounded="rounded" sizes="36px" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-semibold ${active ? "text-brand" : ""}`}>{song.title}</span>
          <span className="block truncate text-[11px] text-white/50">{artistsLine(song)}</span>
        </span>
        <span className="text-[11px] text-white/40 tabular-nums">{formatDuration(song.durationMs)}</span>
      </button>
    </li>
  );
}

export function SongList({ songs, showAlbum = true, onRemove }: { songs: Song[]; showAlbum?: boolean; onRemove?: (song: Song) => void }) {
  if (songs.length === 0) return <p className="py-10 text-center text-white/50">No songs here yet.</p>;
  return (
    <ul className="divide-y divide-white/5" role="list">
      {songs.map((s, i) => (
        <SongRow key={`${s.id}-${i}`} songs={songs} index={i} showAlbum={showAlbum} onRemove={onRemove} />
      ))}
    </ul>
  );
}

function SongRow({ songs, index, showAlbum, onRemove }: { songs: Song[]; index: number; showAlbum: boolean; onRemove?: (song: Song) => void }) {
  const song = songs[index];
  const { active, playing, onPlay } = useSongPlayback(songs, index);
  return (
    <li className={`group grid grid-cols-[2.25rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-white/5 md:grid-cols-[2.25rem_minmax(0,2fr)_minmax(0,1fr)_auto] ${active ? "bg-white/[0.06]" : ""}`}>
      <button onClick={onPlay} className="grid size-9 place-items-center rounded-full text-sm text-white/50 tabular-nums hover:bg-brand hover:text-white" aria-label={playing ? `Pause ${song.title}` : `Play ${song.title}`}>
        {playing ? <PauseIcon size={16} className="text-brand group-hover:text-white" /> : <span className="group-hover:hidden">{index + 1}</span>}
        {!playing && <PlayIcon size={16} className="hidden group-hover:block" />}
      </button>
      <div className="flex min-w-0 items-center gap-3">
        <Artwork src={song.artworkUrl} className="size-11 shrink-0" rounded="rounded-md" sizes="44px" />
        <div className="min-w-0">
          <Link href={songHref(song)} className={`block truncate text-sm font-semibold hover:underline ${active ? "text-brand" : ""}`}>
            {song.title}
          </Link>
          <p className="truncate text-xs text-white/55">
            {song.artists.map((a, i) => (
              <span key={a}>
                {i > 0 && ", "}
                <Link href={artistHref(a)} className="hover:text-white hover:underline">{a}</Link>
              </span>
            ))}
            {song.year && <span className="text-white/35"> · {song.year}</span>}
          </p>
        </div>
      </div>
      {showAlbum ? (
        <div className="hidden min-w-0 md:block">
          {song.album &&
            (song.albumId ? (
              <Link href={albumHref(song.albumId)} className="block truncate text-xs text-white/55 hover:text-white hover:underline">{song.album}</Link>
            ) : (
              <span className="block truncate text-xs text-white/55">{song.album}</span>
            ))}
          <div className="mt-1 flex gap-1">
            {song.sources.map((src) => <SourceBadge key={src.provider} provider={src.provider} />)}
          </div>
        </div>
      ) : (
        <div className="hidden gap-1 md:flex">
          {song.sources.map((src) => <SourceBadge key={src.provider} provider={src.provider} />)}
        </div>
      )}
      <div className="flex items-center gap-3">
        <LikeButton song={song} />
        <SongMenu song={song} />
        <span className="hidden w-12 text-right text-xs text-white/40 tabular-nums sm:block">{formatDuration(song.durationMs)}</span>
        {onRemove && (
          <button onClick={() => onRemove(song)} className="text-white/40 hover:text-red-400" aria-label={`Remove ${song.title}`}>
            <TrashIcon size={16} />
          </button>
        )}
      </div>
    </li>
  );
}

export function PlayAllButton({ songs, label = "Play all" }: { songs: Song[]; label?: string }) {
  const { playSongs } = usePlayer();
  return (
    <button
      onClick={() => playSongs(songs, 0)}
      disabled={songs.length === 0}
      className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/30 transition hover:scale-[1.03] disabled:opacity-40"
    >
      <PlayIcon size={16} /> {label}
    </button>
  );
}

export function SongScroller({ songs }: { songs: Song[] }) {
  return (
    <div className="-mx-2 flex snap-x gap-1 overflow-x-auto pb-2 scrollbar-thin">
      {songs.map((s, i) => <SongCard key={s.id} songs={songs} index={i} />)}
    </div>
  );
}
