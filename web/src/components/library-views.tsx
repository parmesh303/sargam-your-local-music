"use client";

import Link from "next/link";
import { use } from "react";
import { useRouter } from "next/navigation";
import { ArtistCircle, EmptyState } from "@/components/cards";
import { PlayAllButton, SongList } from "@/components/songs";
import { ClockIcon, HeartIcon, ListIcon, MicIcon, PlusIcon } from "@/components/ui/icons";
import { library, useHydrated, useLibrary } from "@/lib/library";

function Header({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50">{kicker}</p>
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
      </div>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

export function LibraryView() {
  const { favorites, recent, playlists, artists } = useLibrary();
  const router = useRouter();
  const hydrated = useHydrated();
  if (!hydrated) return null;

  const create = () => {
    const name = window.prompt("Playlist name");
    if (name) router.push(`/playlist/${library.createPlaylist(name)}`);
  };

  const tile = "flex aspect-square flex-col justify-end rounded-2xl p-4 transition hover:scale-[1.02]";
  return (
    <div>
      <Header kicker="Your library" title="Playlists & favourites">
        <button onClick={create} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black hover:scale-105">
          <PlusIcon size={16} /> New playlist
        </button>
      </Header>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        <Link href="/library/favorites" className={`${tile} bg-gradient-to-br from-brand to-rose-700`}>
          <HeartIcon filled size={32} />
          <p className="mt-3 font-bold">Favourites</p>
          <p className="text-xs text-white/75">{favorites.length} songs</p>
        </Link>
        <Link href="/library/recent" className={`${tile} bg-gradient-to-br from-indigo-600 to-sky-700`}>
          <ClockIcon size={32} />
          <p className="mt-3 font-bold">Recently played</p>
          <p className="text-xs text-white/75">{recent.length} songs</p>
        </Link>
        <Link href="/library/artists" className={`${tile} bg-gradient-to-br from-amber-500 to-orange-700`}>
          <MicIcon size={32} />
          <p className="mt-3 font-bold">Favourite artists</p>
          <p className="text-xs text-white/75">{artists.length} artists</p>
        </Link>
        {playlists.map((p) => (
          <Link key={p.id} href={`/playlist/${p.id}`} className={`${tile} bg-surface-2 ring-1 ring-white/5`}>
            <ListIcon size={32} className="text-white/40" />
            <p className="mt-3 truncate font-bold">{p.name}</p>
            <p className="text-xs text-white/55">{p.songs.length} songs</p>
          </Link>
        ))}
      </div>
      <p className="mt-10 text-xs text-white/35">Saved in this browser only – no sign-up required. Clearing site data removes your library.</p>
    </div>
  );
}

export function FavoriteArtistsView() {
  const { artists } = useLibrary();
  if (!useHydrated()) return null;
  return (
    <div>
      <Header kicker="Library" title="Favourite artists" />
      {artists.length ? (
        <div className="grid grid-cols-2 justify-items-center gap-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {artists.map((a) => <ArtistCircle key={a.name} artist={a} size="lg" />)}
        </div>
      ) : (
        <EmptyState title="No favourite artists yet">Tap the heart on any artist to follow them here.</EmptyState>
      )}
    </div>
  );
}

export function FavoritesView() {
  const { favorites } = useLibrary();
  if (!useHydrated()) return null;
  return (
    <div>
      <Header kicker="Library" title="Favourites"><PlayAllButton songs={favorites} /></Header>
      {favorites.length ? (
        <SongList songs={favorites} onRemove={(s) => library.toggleFavorite(s)} />
      ) : (
        <EmptyState title="No favourites yet">Tap the heart on any song to save it here.</EmptyState>
      )}
    </div>
  );
}

export function RecentView() {
  const { recent } = useLibrary();
  if (!useHydrated()) return null;
  return (
    <div>
      <Header kicker="Library" title="Recently played">
        <PlayAllButton songs={recent} />
        {recent.length > 0 && <button onClick={library.clearRecent} className="text-sm text-white/55 hover:text-white">Clear</button>}
      </Header>
      {recent.length ? <SongList songs={recent} /> : <EmptyState title="Nothing played yet">Songs you play will show up here.</EmptyState>}
    </div>
  );
}

export function PlaylistView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { playlists } = useLibrary();
  const router = useRouter();
  const hydrated = useHydrated();
  if (!hydrated) return null;

  const playlist = playlists.find((p) => p.id === id);
  if (!playlist) {
    return (
      <EmptyState title="Playlist not found in this browser">
        <Link href="/library" className="text-brand hover:underline">Back to your library</Link>
      </EmptyState>
    );
  }

  return (
    <div>
      <Header kicker="Playlist" title={playlist.name}>
        <PlayAllButton songs={playlist.songs} />
        <button
          onClick={() => {
            const name = window.prompt("Rename playlist", playlist.name);
            if (name) library.renamePlaylist(playlist.id, name);
          }}
          className="rounded-full px-4 py-2 text-sm ring-1 ring-white/20 hover:ring-white/60"
        >
          Rename
        </button>
        <button
          onClick={() => {
            if (window.confirm(`Delete "${playlist.name}"?`)) {
              library.deletePlaylist(playlist.id);
              router.push("/library");
            }
          }}
          className="rounded-full px-4 py-2 text-sm text-red-300 ring-1 ring-red-400/40 hover:ring-red-400"
        >
          Delete
        </button>
      </Header>
      {playlist.songs.length ? (
        <SongList songs={playlist.songs} onRemove={(s) => library.removeFromPlaylist(playlist.id, s.id)} />
      ) : (
        <EmptyState title="This playlist is empty">Use the + button on any song to add it here.</EmptyState>
      )}
    </div>
  );
}
