import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/cards";
import { Artwork, PlayAllButton, SongList } from "@/components/songs";
import { ExternalIcon } from "@/components/ui/icons";
import { getAlbum } from "@/lib/api";
import { artistHref } from "@/lib/format";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const data = await getAlbum((await params).id);
  if (!data) return { title: "Album not found" };
  const { album } = data;
  return {
    title: `${album.title}${album.year ? ` (${album.year})` : ""} – songs`,
    description: `All songs from ${album.title}${album.artist ? ` by ${album.artist}` : ""}. Play on YouTube, Spotify or Apple Music.`,
    alternates: { canonical: `/album/${album.id}` },
    openGraph: { type: "music.album", images: album.artworkUrl ? [album.artworkUrl] : [] },
  };
}

export default function AlbumPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" />}>
      <AlbumContent params={params} />
    </Suspense>
  );
}

async function AlbumContent({ params }: { params: Params }) {
  const { id } = await params;
  const data = /^\d{1,15}$/.test(id) ? await getAlbum(id) : null;
  if (!data) return <EmptyState title="We couldn't find this album" />;
  const { album, tracks, externalUrl } = data;
  const mainArtist = album.artist?.split(/,|&/)[0]?.trim();

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 md:flex-row md:items-end">
        <Artwork src={album.artworkUrl} className="aspect-square w-48 shrink-0 shadow-2xl md:w-60" rounded="rounded-2xl" sizes="240px" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/50">Album / Movie</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-5xl">{album.title}</h1>
          <p className="mt-3 text-sm text-white/60">
            {mainArtist && <Link href={artistHref(mainArtist)} className="font-semibold text-white hover:underline">{album.artist}</Link>}
            {album.year && ` · ${album.year}`} · {tracks.length} songs
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PlayAllButton songs={tracks} />
            {externalUrl && (
              <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-white/60 hover:text-white">
                Open in Apple Music <ExternalIcon size={14} />
              </a>
            )}
          </div>
        </div>
      </header>
      <SongList songs={tracks} showAlbum={false} />
    </div>
  );
}
