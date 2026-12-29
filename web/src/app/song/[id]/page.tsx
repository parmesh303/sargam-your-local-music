import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlbumCard, ArtistCircle, EmptyState, Panel, Scroller, Section } from "@/components/cards";
import { SongPlayOptions } from "@/components/song-play-options";
import { Artwork, SongList } from "@/components/songs";
import { getCredits, getSong } from "@/lib/api";
import { albumHref, artistHref, formatDuration } from "@/lib/format";

type Params = Promise<{ id: string }>;

function decode(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const data = await getSong(decode((await params).id));
  if (!data) return { title: "Song not found" };
  const { song } = data;
  const artists = song.artists.join(", ");
  const description = `Listen to ${song.title} by ${artists}${song.album ? ` from ${song.album}` : ""}${song.year ? ` (${song.year})` : ""}. Play on YouTube, Spotify or Apple Music.`;
  return {
    title: `${song.title} – ${artists}`,
    description,
    alternates: { canonical: `/song/${encodeURIComponent(song.id)}` },
    openGraph: { title: `${song.title} – ${artists}`, description, type: "music.song", images: song.artworkUrl ? [song.artworkUrl] : [] },
  };
}

export default function SongPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <SongContent params={params} />
    </Suspense>
  );
}

async function SongContent({ params }: { params: Params }) {
  const id = decode((await params).id);
  const data = await getSong(id);
  if (!data) return <EmptyState title="We couldn't find this song">It may have been removed by the provider.</EmptyState>;
  const { song, related, albumTracks, relatedAlbums, artist } = data;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MusicRecording",
    name: song.title,
    byArtist: song.artists.map((a) => ({ "@type": "MusicGroup", name: a })),
    inAlbum: song.album ? { "@type": "MusicAlbum", name: song.album } : undefined,
    datePublished: song.year ? String(song.year) : undefined,
    image: song.artworkUrl,
    genre: song.genre,
  };

  return (
    <div className="space-y-10">
      {/* Escape "<" so provider metadata can never break out of the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <header className="flex flex-col gap-6 md:flex-row md:items-end">
        <Artwork src={song.artworkUrl} className="aspect-square w-48 shrink-0 shadow-2xl md:w-60" rounded="rounded-2xl" sizes="240px" />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/50">Song</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-5xl">{song.title}</h1>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-white/45">Singer(s)</dt>
            <dd>
              {song.artists.map((a, i) => (
                <span key={a}>
                  {i > 0 && ", "}
                  <Link href={artistHref(a)} className="font-medium hover:text-brand hover:underline">{a}</Link>
                </span>
              ))}
            </dd>
            {song.album && (
              <>
                <dt className="text-white/45">Movie / Album</dt>
                <dd>{song.albumId ? <Link href={albumHref(song.albumId)} className="font-medium hover:text-brand hover:underline">{song.album}</Link> : song.album}</dd>
              </>
            )}
            <Suspense fallback={<><dt className="text-white/45">Music director</dt><dd className="text-white/35">Loading…</dd></>}>
              <CreditsRows id={song.id} />
            </Suspense>
            {song.year && (<><dt className="text-white/45">Released</dt><dd>{song.year}</dd></>)}
            {song.durationMs && (<><dt className="text-white/45">Duration</dt><dd>{formatDuration(song.durationMs)}</dd></>)}
            {song.genre && (<><dt className="text-white/45">Genre</dt><dd>{song.genre}</dd></>)}
          </dl>
        </div>
      </header>

      <SongPlayOptions song={song} />

      {albumTracks.length > 1 && (
        <Section title={`More from ${song.album ?? "this album"}`} href={song.albumId ? albumHref(song.albumId) : undefined}>
          <SongList songs={albumTracks} showAlbum={false} />
        </Section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {related.length > 0 && (
          <Section title="Similar songs" className="min-w-0">
            <SongList songs={related} />
          </Section>
        )}
        <Panel className="h-fit">
          <h2 className="mb-4 text-lg font-bold">Artist</h2>
          <div className="flex items-center gap-4">
            <ArtistCircle artist={artist} size="lg" />
            <div className="text-sm text-white/60">
              <p>Explore top songs, albums and similar artists.</p>
              <Link href={artistHref(artist.name)} className="mt-2 inline-block font-semibold text-brand hover:underline">View profile →</Link>
            </div>
          </div>
        </Panel>
      </div>

      {relatedAlbums.length > 0 && (
        <Section title="Related albums">
          <Scroller>{relatedAlbums.map((a) => <AlbumCard key={a.id} album={a} />)}</Scroller>
        </Section>
      )}
    </div>
  );
}

async function CreditsRows({ id }: { id: string }) {
  const credits = await getCredits(id);
  const composers = credits?.composers ?? [];
  const lyricists = credits?.lyricists ?? [];
  const value = (names: string[]) =>
    names.length ? names.map((n, i) => (
      <span key={n}>{i > 0 && ", "}<Link href={`/search?q=${encodeURIComponent(n)}`} className="hover:text-brand hover:underline">{n}</Link></span>
    )) : <span className="text-white/35">Not available</span>;
  return (
    <>
      <dt className="text-white/45">Music director</dt>
      <dd>{value(composers)}</dd>
      <dt className="text-white/45">Lyricist</dt>
      <dd>{value(lyricists)}</dd>
    </>
  );
}

function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="flex gap-6">
        <div className="size-48 rounded-2xl bg-surface-2 md:size-60" />
        <div className="flex-1 space-y-3 pt-10">
          <div className="h-10 w-2/3 rounded bg-surface-2" />
          <div className="h-4 w-1/3 rounded bg-surface-2" />
          <div className="h-4 w-1/4 rounded bg-surface-2" />
        </div>
      </div>
      {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-14 rounded-lg bg-surface-2" />)}
    </div>
  );
}
