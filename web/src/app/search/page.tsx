import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryChip, EmptyState } from "@/components/cards";
import { SearchResults } from "@/components/search-results";
import { getHome, searchSongs } from "@/lib/api";
import type { SearchFilters } from "@/lib/types";

type Params = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Search Hindi songs" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export default function SearchPage({ searchParams }: { searchParams: Params }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}

async function Results({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const q = first(sp.q)?.slice(0, 100) ?? "";
  const year = first(sp.year);
  const provider = first(sp.provider);
  const filters: SearchFilters = {
    singer: first(sp.singer)?.slice(0, 100),
    movie: first(sp.movie)?.slice(0, 150),
    year: year && /^\d{4}$/.test(year) ? year : undefined,
    provider: provider && ["youtube", "spotify", "itunes"].includes(provider) ? provider : undefined,
  };

  if (!q) return <BrowseAll />;

  const data = await searchSongs(q, filters);
  if (!data) {
    return <EmptyState title="Search is temporarily unavailable">Please try again in a moment.</EmptyState>;
  }
  return <SearchResults key={JSON.stringify([q, filters])} initial={data} filters={filters} />;
}

async function BrowseAll() {
  const home = await getHome();
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Search any Hindi song</h1>
        <p className="mt-1 text-white/55">Try a song (Tum Hi Ho), a movie (Aashiqui 2), a singer (Arijit Singh), a composer (A. R. Rahman), a lyricist (Gulzar) or a year (1994).</p>
      </div>
      {home && (
        <>
          <h2 className="text-lg font-bold">Browse all</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {[...home.categories, ...home.decades].map((c) => <CategoryChip key={c.slug} category={c} size="lg" />)}
          </div>
        </>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="animate-pulse space-y-2" aria-busy="true" aria-label="Loading results">
      <div className="mb-6 h-7 w-64 rounded bg-surface-2" />
      {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-14 rounded-lg bg-surface-2" />)}
    </div>
  );
}
