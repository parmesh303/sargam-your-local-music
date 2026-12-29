import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRightIcon, DiscIcon, MicIcon } from "@/components/ui/icons";
import { FavoriteArtistButton } from "@/components/song-actions";
import { albumHref, artistHref, formatCount } from "@/lib/format";
import type { Album, Artist, Category } from "@/lib/types";

export function Section({ title, href, children, className = "" }: { title: string; href?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className} aria-label={title}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <h2 className="text-lg font-bold tracking-tight md:text-xl">{title}</h2>
        {href && (
          <Link href={href} className="inline-flex shrink-0 items-center text-xs font-semibold text-white/55 hover:text-white">
            View all <ChevronRightIcon size={14} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-surface-2 p-4 ring-1 ring-white/5 md:p-5 ${className}`}>{children}</div>;
}

export function ArtistCircle({ artist, size = "md" }: { artist: Artist; size?: "md" | "lg" }) {
  const dim = size === "lg" ? "size-28 md:size-32" : "size-20 md:size-24";
  return (
    <div className="relative w-24 shrink-0 snap-start md:w-28">
      <Link href={artistHref(artist.name)} className="group flex flex-col items-center text-center">
        <div className={`relative overflow-hidden rounded-full bg-surface-3 ring-2 ring-brand/70 ring-offset-2 ring-offset-surface-2 transition group-hover:ring-brand ${dim}`}>
          {artist.imageUrl ? (
            <Image src={artist.imageUrl} alt={artist.name} fill sizes="128px" className="object-cover transition group-hover:scale-105" />
          ) : (
            <MicIcon className="absolute inset-0 m-auto text-white/30" size={28} />
          )}
        </div>
        <p className="mt-2 w-full truncate text-sm font-semibold">{artist.name}</p>
        {formatCount(artist.fans) && <p className="text-[11px] text-white/45">{formatCount(artist.fans)} fans</p>}
      </Link>
      <div className={`absolute ${size === "lg" ? "right-0 top-20 md:top-24" : "right-0 top-12 md:top-16"}`}>
        <FavoriteArtistButton artist={artist} variant="icon" />
      </div>
    </div>
  );
}

export function AlbumCard({ album }: { album: Album }) {
  return (
    <Link href={albumHref(album.id)} className="group w-40 shrink-0 snap-start rounded-xl p-2 transition hover:bg-white/5 sm:w-44">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-3">
        {album.artworkUrl ? (
          <Image src={album.artworkUrl} alt="" fill sizes="176px" className="object-cover transition group-hover:scale-105" />
        ) : (
          <DiscIcon className="absolute inset-0 m-auto text-white/25" size={32} />
        )}
      </div>
      <p className="mt-2 truncate text-sm font-semibold">{album.title}</p>
      <p className="truncate text-xs text-white/55">
        {album.artist}
        {album.year ? ` · ${album.year}` : ""}
      </p>
    </Link>
  );
}

export function CategoryChip({ category, size = "sm" }: { category: Category; size?: "sm" | "lg" }) {
  if (size === "lg") {
    return (
      <Link
        href={`/category/${category.slug}`}
        className="group relative flex h-28 overflow-hidden rounded-xl p-4 transition hover:scale-[1.02]"
        style={{ background: `linear-gradient(135deg, ${category.color}, ${category.color}66)` }}
      >
        <span className="text-lg font-bold leading-tight drop-shadow">{category.title}</span>
        <span className="absolute bottom-3 left-4 right-4 truncate text-xs text-white/80">{category.description}</span>
      </Link>
    );
  }
  return (
    <Link
      href={`/category/${category.slug}`}
      className="rounded-lg px-3 py-2 text-xs font-semibold text-white shadow transition hover:brightness-110"
      style={{ backgroundColor: category.color }}
    >
      {category.title}
    </Link>
  );
}

export function Scroller({ children }: { children: ReactNode }) {
  return <div className="-mx-2 flex snap-x gap-1 overflow-x-auto pb-2 scrollbar-thin">{children}</div>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-10 text-center ring-1 ring-white/5">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-white/55">{children}</div>}
    </div>
  );
}
