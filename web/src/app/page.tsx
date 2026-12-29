import { Suspense } from "react";
import { AdSlot } from "@/components/ad-slot";
import { AlbumCard, ArtistCircle, CategoryChip, EmptyState, Panel, Scroller, Section } from "@/components/cards";
import { NowPlayingCard } from "@/components/now-playing-card";
import { ChartList, SongScroller, TrendingCard } from "@/components/songs";
import { getHome } from "@/lib/api";
import { SLOGAN, TAGLINE } from "@/lib/brand";

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const home = await getHome();
  if (!home) {
    return (
      <EmptyState title="Music sources are warming up">
        We couldn&apos;t reach our catalogue service. Please refresh in a moment.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-10">
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand/25 via-surface-2 to-surface-1 px-6 py-7 ring-1 ring-white/5 md:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-bright">{TAGLINE}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">{SLOGAN}</h1>
        <p className="mt-2 max-w-xl text-sm text-white/60">
          Hindi &amp; Bollywood hits from every era – search, discover and play in one place.
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Section title="Trending Hits" href="/charts" className="min-w-0 xl:col-span-2">
          <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2 scrollbar-thin">
            {home.trending.map((s, i) => <TrendingCard key={s.id} songs={home.trending} index={i} rank={i + 1} />)}
          </div>
        </Section>

        <div className="min-w-0 space-y-6">
          <Panel>
            <Section title="Top Artists" href="/artists">
              <Scroller>{home.popularSingers.map((a) => <ArtistCircle key={a.name} artist={a} />)}</Scroller>
            </Section>
          </Panel>
          <div className="grid gap-6 md:grid-cols-2">
            <Panel>
              <Section title="Genres" href="/categories">
                <div className="flex flex-wrap gap-2">
                  {home.categories.map((c) => <CategoryChip key={c.slug} category={c} />)}
                </div>
              </Section>
            </Panel>
            <Panel>
              <Section title="Charts" href="/charts">
                <ChartList songs={home.charts} limit={5} />
              </Section>
            </Panel>
          </div>
        </div>

        <aside className="hidden xl:block" aria-label="Player">
          <NowPlayingCard fallback={home.charts} />
        </aside>
      </div>

      {home.sections.map((s, i) => (
        <div key={s.slug} className="space-y-10">
          <Section title={s.title} href={s.slug === "youtube-trending" ? undefined : `/category/${s.slug}`}>
            <SongScroller songs={s.songs} />
          </Section>
          {i === 1 && <AdSlot slot="home-1" />}
          {i === 2 && (
            <Section title="Music by Decade" href="/categories#decades">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {home.decades.map((d) => <CategoryChip key={d.slug} category={d} size="lg" />)}
              </div>
            </Section>
          )}
        </div>
      ))}

      {home.recentAlbums.length > 0 && (
        <Section title="Recently Released Albums" href="/albums">
          <Scroller>{home.recentAlbums.map((a) => <AlbumCard key={a.id} album={a} />)}</Scroller>
        </Section>
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-48 rounded bg-surface-2" />
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="aspect-[4/5] w-56 shrink-0 rounded-2xl bg-surface-2" />)}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-48 rounded-2xl bg-surface-2" />
        <div className="h-48 rounded-2xl bg-surface-2" />
      </div>
    </div>
  );
}
