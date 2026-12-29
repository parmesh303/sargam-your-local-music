"use client";

import { usePlayer } from "@/components/player/player-context";
import { LikeButton, SongMenu } from "@/components/song-actions";
import { ExternalIcon, PauseIcon, PlayIcon } from "@/components/ui/icons";
import { PROVIDERS } from "@/lib/format";
import type { ProviderId, Song } from "@/lib/types";

const ORDER: ProviderId[] = ["youtube", "spotify", "itunes"];

export function SongPlayOptions({ song }: { song: Song }) {
  const { current, state, playSongs, toggle } = usePlayer();
  const isCurrent = current?.id === song.id;
  const sources = ORDER.map((p) => song.sources.find((s) => s.provider === p)).filter((s) => s !== undefined);
  const hasYouTube = sources.some((s) => s.provider === "youtube");

  return (
    <section aria-label="Listen" className="rounded-2xl bg-surface-2 p-5 ring-1 ring-white/5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => (isCurrent ? toggle() : playSongs([song], 0))}
          className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition hover:scale-[1.03]"
        >
          {isCurrent && state.playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          {isCurrent && state.playing ? "Pause" : "Play"}
        </button>
        <LikeButton song={song} size={24} />
        <SongMenu song={song} />
      </div>

      <h2 className="mt-5 text-sm font-semibold text-white/70">Available on</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {!hasYouTube && (
          <li>
            <button onClick={() => playSongs([song], 0, "youtube")} className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 hover:ring-white/40">
              <PlayIcon size={12} /> Find on YouTube Music
            </button>
          </li>
        )}
        {sources.map((s) => (
          <li key={s.provider} className={`inline-flex items-center overflow-hidden rounded-full text-xs font-semibold ring-1 ${PROVIDERS[s.provider].badge}`}>
            <button onClick={() => playSongs([song], 0, s.provider)} className="inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-white/10" aria-label={`Play on ${PROVIDERS[s.provider].label}`}>
              <PlayIcon size={12} /> {PROVIDERS[s.provider].label}
              <span className="font-normal opacity-70">· {PROVIDERS[s.provider].note}</span>
              {s.official && s.provider === "youtube" && <span className="rounded bg-white/15 px-1 text-[9px]">OFFICIAL</span>}
            </button>
            {s.externalUrl && (
              <a href={s.externalUrl} target="_blank" rel="noopener noreferrer" className="border-l border-white/10 px-2 py-1.5 hover:bg-white/10" aria-label={`Open in ${PROVIDERS[s.provider].label}`}>
                <ExternalIcon size={12} />
              </a>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-white/35">
        Playback uses each provider&apos;s official player. Sargam does not host or download audio.
      </p>
    </section>
  );
}
