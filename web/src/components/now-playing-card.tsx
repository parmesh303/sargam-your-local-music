"use client";

import { usePlayer } from "@/components/player/player-context";
import { SeekBar, SourceBadge, TransportControls } from "@/components/player/player-bar";
import { Artwork } from "@/components/songs";
import { QueueIcon } from "@/components/ui/icons";
import { artistsLine } from "@/lib/format";
import type { Song } from "@/lib/types";

/** The "Player" card from the design; offers to start the charts when nothing is playing. */
export function NowPlayingCard({ fallback }: { fallback: Song[] }) {
  const { current, state, playSongs, setExpanded, setQueueOpen } = usePlayer();
  const song = current ?? fallback[0];

  return (
    <div className="flex h-full flex-col rounded-2xl bg-surface-2 p-5 ring-1 ring-white/5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">Player</h2>
        <button onClick={() => { setExpanded(true); setQueueOpen(true); }} disabled={!current} className="text-white/60 hover:text-white disabled:opacity-30" aria-label="Open queue">
          <QueueIcon />
        </button>
      </div>
      {song ? (
        <>
          <button onClick={() => (current ? setExpanded(true) : playSongs(fallback, 0))} className="group relative block" aria-label={current ? "Open full-screen player" : `Play ${song.title}`}>
            <Artwork src={song.artworkUrl} className="aspect-square w-full" rounded="rounded-xl" sizes="320px" />
            <span className="absolute inset-0 rounded-xl bg-black/0 transition group-hover:bg-black/30" />
          </button>
          <div className="mt-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold">{song.title}</p>
              <p className="truncate text-xs text-white/55">{artistsLine(song)}</p>
            </div>
            {current && state.source && <SourceBadge provider={state.source.provider} />}
          </div>
          {current ? (
            <>
              <SeekBar className="mt-3" />
              <div className="mt-3 flex justify-center">
                <TransportControls />
              </div>
            </>
          ) : (
            <button onClick={() => playSongs(fallback, 0)} className="mt-4 rounded-full bg-brand py-2.5 text-sm font-semibold text-white hover:brightness-110">
              Play Top Charts
            </button>
          )}
        </>
      ) : (
        <p className="text-sm text-white/50">Pick a song to start listening.</p>
      )}
    </div>
  );
}
