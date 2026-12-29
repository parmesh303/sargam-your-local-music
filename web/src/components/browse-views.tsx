import type { Metadata } from "next";
import { Suspense } from "react";
import { AlbumCard, ArtistCircle, CategoryChip, EmptyState, Section } from "@/components/cards";
import { PlayAllButton, SongList } from "@/components/songs";
import { getHome } from "@/lib/api";
import type { HomeFeed } from "@/lib/types";

/** Small pages derived from the cached home feed. */

function WithHome({ children }: { children: (home: HomeFeed) => React.ReactNode }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" />}>
      <HomeLoader>{children}</HomeLoader>
    </Suspense>
  );
}

async function HomeLoader({ children }: { children: (home: HomeFeed) => React.ReactNode }) {
  const home = await getHome();
  return home ? children(home) : <EmptyState title="Temporarily unavailable">Please refresh in a moment.</EmptyState>;
}

export const categoriesMetadata: Metadata = {
  title: "Hindi music genres & decades",
  description: "Browse Bollywood romantic, sad, party, devotional, ghazal and indie Hindi songs, or explore music by decade from the 60s to today.",
};

export function CategoriesView() {
  return (
    <WithHome>
      {(home) => (
        <div className="space-y-10">
          <Section title="Genres & moods">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {home.categories.map((c) => <CategoryChip key={c.slug} category={c} size="lg" />)}
            </div>
          </Section>
          <div id="decades" className="scroll-mt-20">
            <Section title="Music by decade">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {home.decades.map((c) => <CategoryChip key={c.slug} category={c} size="lg" />)}
              </div>
            </Section>
          </div>
        </div>
      )}
    </WithHome>
  );
}

export const chartsMetadata: Metadata = {
  title: "Top songs in India this week",
  description: "The most played songs in India right now, updated daily.",
};

export function ChartsView() {
  return (
    <WithHome>
      {(home) => (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight">Top {home.charts.length} · India</h1>
              <p className="mt-1 text-sm text-white/55">Most-played chart from Apple Music India, refreshed throughout the day.</p>
            </div>
            <PlayAllButton songs={home.charts} />
          </div>
          <SongList songs={home.charts} />
        </div>
      )}
    </WithHome>
  );
}

export const artistsMetadata: Metadata = {
  title: "Popular Hindi singers",
  description: "Arijit Singh, Shreya Ghoshal, Lata Mangeshkar, Kishore Kumar and more of India's most loved voices.",
};

export function ArtistsView() {
  return (
    <WithHome>
      {(home) => (
        <div className="space-y-6">
          <h1 className="text-3xl font-extrabold tracking-tight">Popular singers</h1>
          <div className="grid grid-cols-2 justify-items-center gap-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {home.popularSingers.map((a) => <ArtistCircle key={a.name} artist={a} size="lg" />)}
          </div>
          <p className="text-sm text-white/50">Looking for someone else? Use search – every artist has a profile page.</p>
        </div>
      )}
    </WithHome>
  );
}

export const albumsMetadata: Metadata = {
  title: "Recently released albums",
  description: "New and popular Hindi film soundtracks and albums.",
};

export function AlbumsView() {
  return (
    <WithHome>
      {(home) => (
        <div className="space-y-6">
          <h1 className="text-3xl font-extrabold tracking-tight">Recently released albums</h1>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {home.recentAlbums.map((a) => <AlbumCard key={a.id} album={a} />)}
          </div>
        </div>
      )}
    </WithHome>
  );
}
