"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { availableProviders, usePlayer } from "@/components/player/player-context";
import { SeekBar, SourceBadge, TransportControls, VolumeControl } from "@/components/player/player-bar";
import { LikeButton } from "@/components/song-actions";
import { ChevronDownIcon, CloseIcon, ExternalIcon, MusicIcon, QueueIcon } from "@/components/ui/icons";
import { PROVIDERS, artistHref, artistsLine, isKaraoke, songHref } from "@/lib/format";

export function FullPlayer() {
  const { state, current, setExpanded, setQueueOpen, switchProvider } = usePlayer();
  const open = state.expanded && Boolean(current);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setExpanded]);

  if (!open || !current) return null;
  const provider = state.source?.provider;
  const external = current.sources.find((s) => s.provider === provider)?.externalUrl ?? current.sources[0]?.externalUrl;
  const mediaW = `w-[min(92vw,720px)] ${state.queueOpen ? "lg:w-[min(calc(92vw-24rem),720px)]" : ""}`;
  return (
    <>
    <div role="dialog" aria-modal="true" aria-label="Now playing" className="fixed inset-0 z-[60] overflow-hidden bg-surface-0">
      {current.artworkUrl && (
        <Image src={current.artworkUrl} alt="" fill sizes="100vw" className="scale-110 object-cover opacity-25 blur-3xl" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-surface-0/40 via-surface-0/80 to-surface-0" />

      <header className="relative z-10 flex h-16 items-center justify-between px-4 md:px-8">
        <button onClick={() => setExpanded(false)} className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close full-screen player">
          <ChevronDownIcon size={26} />
        </button>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Now playing</p>
        <button onClick={() => setQueueOpen(!state.queueOpen)} className={`rounded-full p-2 hover:bg-white/10 ${state.queueOpen ? "text-brand" : "text-white/70"}`} aria-label="Toggle queue" aria-pressed={state.queueOpen}>
          <QueueIcon size={22} />
        </button>
      </header>

      <div className={`relative z-10 flex h-[calc(100%-4rem)] flex-col items-center overflow-y-auto px-4 pb-10 ${state.queueOpen ? "lg:pr-96" : ""}`}>
        {/* Spacer matching the fixed-position embed so video/Spotify players sit exactly here. */}
        {provider === "youtube" &&
          (isKaraoke(current) ? (
            <div className={`mt-4 aspect-video shrink-0 ${mediaW}`} />
          ) : (
            <div className="mt-4 aspect-square w-[min(80vw,360px)] shrink-0" />
          ))}
        {provider === "spotify" && <div className={`mt-4 h-[152px] shrink-0 ${mediaW}`} />}
        {provider !== "youtube" && provider !== "spotify" && (
          <div className="relative mt-4 aspect-square w-[min(80vw,360px)] shrink-0 overflow-hidden rounded-2xl bg-surface-3 shadow-2xl">
            {current.artworkUrl ? <Image src={current.artworkUrl} alt="" fill sizes="360px" className="object-cover" priority /> : <MusicIcon size={64} className="absolute inset-0 m-auto text-white/20" />}
          </div>
        )}

        <div className="mt-6 flex w-[min(92vw,720px)] items-start justify-between gap-4">
          <div className="min-w-0">
            <Link href={songHref(current)} onClick={() => setExpanded(false)} className="block truncate text-2xl font-bold hover:underline md:text-3xl">
              {current.title}
            </Link>
            <p className="mt-1 truncate text-white/60">
              {current.artists.map((a, i) => (
                <span key={a}>
                  {i > 0 && ", "}
                  <Link href={artistHref(a)} onClick={() => setExpanded(false)} className="hover:text-white hover:underline">{a}</Link>
                </span>
              ))}
              {current.album && <span className="text-white/40"> · {current.album}</span>}
            </p>
          </div>
          <LikeButton song={current} size={24} className="mt-2" />
        </div>

        <SeekBar className="mt-5 w-[min(92vw,720px)]" />
        <div className="mt-4">
          <TransportControls size="lg" />
        </div>
        <VolumeControl className="mt-5" />

        <section className="mt-8 w-[min(92vw,720px)] rounded-xl bg-white/5 p-4" aria-label="Playback source">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-white/50">Play on:</span>
            {availableProviders(current).map((p) => (
              <button
                key={p}
                onClick={() => switchProvider(p)}
                aria-pressed={provider === p}
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${provider === p ? "bg-brand text-white ring-brand" : "ring-white/20 hover:ring-white/50"}`}
              >
                {PROVIDERS[p].label} <span className="font-normal opacity-70">· {PROVIDERS[p].note}</span>
              </button>
            ))}
            {external && (
              <a href={external} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-white/60 hover:text-white">
                Open in {provider ? PROVIDERS[provider].label : "provider"} <ExternalIcon size={14} />
              </a>
            )}
          </div>
          {provider === "spotify" && <p className="mt-2 text-xs text-white/40">Spotify controls its own volume. Log in to Spotify in this browser for full tracks.</p>}
          {provider === "itunes" && <p className="mt-2 text-xs text-white/40">Apple provides a 30-second preview. Open in Apple Music for the full song.</p>}
          {state.status === "error" && <p className="mt-2 text-xs text-red-300">This song can&apos;t be played here. Try another provider or open it externally.</p>}
        </section>
      </div>
    </div>
    {state.queueOpen && <QueueDrawer />}
    </>
  );
}

function QueueDrawer() {
  const { state, jump, removeAt, setQueueOpen } = usePlayer();
  return (
    <aside className="fixed inset-y-0 right-0 z-[75] flex w-full max-w-sm flex-col border-l border-white/10 bg-surface-1/95 backdrop-blur lg:w-96" aria-label="Queue">
      <div className="flex h-16 items-center justify-between px-4">
        <h2 className="font-semibold">Queue · {state.queue.length}</h2>
        <button onClick={() => setQueueOpen(false)} className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close queue">
          <CloseIcon />
        </button>
      </div>
      <ol className="flex-1 overflow-y-auto px-2 pb-6">
        {state.queue.map((s, i) => (
          <li key={`${s.id}-${i}`} className={`group flex items-center gap-3 rounded-lg px-2 py-2 ${i === state.index ? "bg-brand/15" : "hover:bg-white/5"}`}>
            <button onClick={() => jump(i)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-current={i === state.index}>
              <span className="relative size-10 shrink-0 overflow-hidden rounded bg-surface-3">
                {s.artworkUrl && <Image src={s.artworkUrl} alt="" fill sizes="40px" className="object-cover" />}
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-sm ${i === state.index ? "font-semibold text-brand" : ""}`}>{s.title}</span>
                <span className="block truncate text-xs text-white/50">{artistsLine(s)}</span>
              </span>
            </button>
            {i !== state.index && (
              <button onClick={() => removeAt(i)} className="text-white/30 opacity-0 hover:text-white group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${s.title} from queue`}>
                <CloseIcon size={16} />
              </button>
            )}
            {i === state.index && state.source && <SourceBadge provider={state.source.provider} />}
          </li>
        ))}
      </ol>
    </aside>
  );
}
