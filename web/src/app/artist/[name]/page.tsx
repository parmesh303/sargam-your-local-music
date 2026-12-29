import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { AlbumCard, ArtistCircle, EmptyState, Scroller, Section } from "@/components/cards";
import { PlayAllButton, SongList } from "@/components/songs";
import { FavoriteArtistButton } from "@/components/song-actions";
import { MicIcon } from "@/components/ui/icons";
import { getArtist } from "@/lib/api";
import { formatCount } from "@/lib/format";

type Params = Promise<{ name: string }>;

const decodeName = (name: string) => {
  try {
    return decodeURIComponent(name).slice(0, 100);
  } catch {
    return name.slice(0, 100);
  }
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const name = decodeName((await params).name);
  const data = await getArtist(name);
  const top = data?.topSongs.slice(0, 3).map((s) => s.title).join(", ");
  return {
    title: `${name} – Hindi songs`,
    description: `Listen to ${name}'s best Hindi songs${top ? ` including ${top}` : ""}. Discover albums and similar artists.`,
    alternates: { canonical: `/artist/${encodeURIComponent(name)}` },
    openGraph: { images: data?.artist.imageUrl ? [data.artist.imageUrl] : [] },
  };
}

export default function ArtistPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" />}>
      <ArtistContent params={params} />
    </Suspense>
  );
}

async function ArtistContent({ params }: { params: Params }) {
  const name = decodeName((await params).name);
  const data = await getArtist(name);
  if (!data) return <EmptyState title={`We couldn't load ${name}`}>Please try again shortly.</EmptyState>;
  const { artist, topSongs, albums, similar } = data;

  return (
    <div className="space-y-10">
      <header className="relative -mx-4 -mt-6 overflow-hidden px-4 pb-8 pt-16 md:-mx-8 md:px-8">
        {artist.imageUrl && <Image src={artist.imageUrl} alt="" fill sizes="100vw" className="object-cover opacity-30 blur-2xl" priority />}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-surface-0" />
        <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-end">
          <div className="relative size-40 overflow-hidden rounded-full bg-surface-3 shadow-2xl ring-4 ring-brand/60 md:size-52">
            {artist.imageUrl ? <Image src={artist.imageUrl} alt={artist.name} fill sizes="208px" className="object-cover" priority /> : <MicIcon size={48} className="absolute inset-0 m-auto text-white/30" />}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Artist</p>
            <h1 className="text-4xl font-extrabold tracking-tight md:text-6xl">{artist.name}</h1>
            {formatCount(artist.fans) && <p className="mt-2 text-sm text-white/60">{formatCount(artist.fans)} fans</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PlayAllButton songs={topSongs} label="Play top songs" />
              <FavoriteArtistButton artist={artist} />
            </div>
          </div>
        </div>
      </header>

      <Section title="Popular songs">
        <SongList songs={topSongs} />
      </Section>

      {albums.length > 0 && (
        <Section title="Albums & movies">
          <Scroller>{albums.map((a) => <AlbumCard key={a.id} album={a} />)}</Scroller>
        </Section>
      )}

      {similar.length > 0 && (
        <Section title="Fans also like">
          <Scroller>{similar.map((a) => <ArtistCircle key={a.name} artist={a} />)}</Scroller>
        </Section>
      )}
    </div>
  );
}
