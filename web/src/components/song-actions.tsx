"use client";

import { useEffect, useRef, useState } from "react";
import { HeartIcon, ListIcon, PlusIcon } from "@/components/ui/icons";
import { usePlayer } from "@/components/player/player-context";
import { library, useIsFavorite, useIsFavoriteArtist, useLibrary } from "@/lib/library";
import type { Artist, Song } from "@/lib/types";

/** Favourite-artist toggle: a pill on artist pages, a small heart on artist circles. */
export function FavoriteArtistButton({ artist, variant = "pill" }: { artist: Artist; variant?: "pill" | "icon" }) {
  const following = useIsFavoriteArtist(artist.name);
  const label = following ? `Remove ${artist.name} from favourite artists` : `Add ${artist.name} to favourite artists`;
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    library.toggleFavoriteArtist(artist);
  };
  if (variant === "icon") {
    return (
      <button type="button" onClick={toggle} aria-label={label} aria-pressed={following}
        className={`grid size-8 place-items-center rounded-full bg-surface-1/90 shadow ring-1 ring-white/10 transition hover:scale-110 ${following ? "text-brand" : "text-white/70"}`}>
        <HeartIcon filled={following} size={15} />
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} aria-label={label} aria-pressed={following}
      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ring-1 transition ${following ? "bg-brand/15 text-brand ring-brand" : "ring-white/30 hover:ring-white"}`}>
      <HeartIcon filled={following} size={16} />
      {following ? "Favourite artist" : "Add to favourites"}
    </button>
  );
}

export function LikeButton({ song, size = 18, className = "" }: { song: Song; size?: number; className?: string }) {
  const liked = useIsFavorite(song.id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        library.toggleFavorite(song);
      }}
      className={`rounded-full transition ${liked ? "text-brand" : "text-white/60 hover:text-white"} ${className}`}
      aria-label={liked ? `Remove ${song.title} from favourites` : `Add ${song.title} to favourites`}
      aria-pressed={liked}
    >
      <HeartIcon filled={liked} size={size} />
    </button>
  );
}

/** "+" menu: add to queue or to a local playlist. */
export function SongMenu({ song }: { song: Song }) {
  const { playlists } = useLibrary();
  const { addToQueue } = usePlayer();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "block w-full truncate px-3 py-2 text-left text-sm hover:bg-white/10 focus:bg-white/10 focus:outline-none";
  const done = () => setOpen(false);

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
        className="rounded-full text-white/60 transition hover:text-white"
        aria-label={`More options for ${song.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <PlusIcon size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-lg border border-white/10 bg-surface-3 py-1 shadow-2xl">
          <button role="menuitem" className={item} onClick={() => (addToQueue(song, true), done())}>
            Play next
          </button>
          <button role="menuitem" className={item} onClick={() => (addToQueue(song), done())}>
            Add to queue
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            role="menuitem"
            className={`${item} text-brand`}
            onClick={() => {
              const name = window.prompt("New playlist name");
              if (name) library.createPlaylist(name, song);
              done();
            }}
          >
            + New playlist
          </button>
          {playlists.map((p) => (
            <button key={p.id} role="menuitem" className={item} onClick={() => (library.addToPlaylist(p.id, song), done())}>
              <ListIcon size={14} className="mr-2 inline text-white/40" />
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
