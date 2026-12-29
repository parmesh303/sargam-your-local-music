"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdSlot } from "@/components/ad-slot";
import { PlayAllButton, SongList } from "@/components/songs";
import { CloseIcon, FilterIcon, Spinner } from "@/components/ui/icons";
import { PROVIDERS } from "@/lib/format";
import type { Facet, ProviderId, SearchFilters, SearchResponse, Song } from "@/lib/types";

const FILTER_LABELS: Record<keyof SearchFilters, string> = { singer: "Singer", movie: "Movie", year: "Year", provider: "Provider" };

function hrefWith(q: string, filters: SearchFilters, change: Partial<SearchFilters>): string {
  const next = { ...filters, ...change };
  const p = new URLSearchParams({ q });
  for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
  return `/search?${p}`;
}

export function SearchResults({ initial, filters }: { initial: SearchResponse; filters: SearchFilters }) {
  const [songs, setSongs] = useState<Song[]>(initial.results);
  const [page, setPage] = useState(initial.page);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loading, setLoading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const q = initial.query;

  // Infinite scroll: load the next page when the sentinel scrolls into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || loading) return;
      setLoading(true);
      try {
        const p = new URLSearchParams({ q, page: String(page + 1), size: String(initial.size) });
        for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
        const res = await fetch(`/api/v1/search?${p}`);
        if (res.ok) {
          const next = (await res.json()) as SearchResponse;
          setSongs((prev) => [...prev, ...next.results.filter((s) => !prev.some((x) => x.id === s.id))]);
          setPage(next.page);
          setHasMore(next.hasMore);
        } else {
          setHasMore(false);
        }
      } finally {
        setLoading(false);
      }
    }, { rootMargin: "400px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [q, page, hasMore, loading, filters, initial.size]);

  const active = (Object.keys(FILTER_LABELS) as (keyof SearchFilters)[]).filter((k) => filters[k]);
  const facets = initial.facets;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/45">Search results</p>
          <h1 className="text-2xl font-bold md:text-3xl">“{q}”</h1>
          <p className="mt-1 text-sm text-white/50">
            {initial.total} songs ·{" "}
            {initial.providers.map((p, i) => (
              <span key={p.provider} className={p.status === "OK" ? "" : "text-white/30"} title={`${p.status} · ${p.tookMs} ms`}>
                {i > 0 && " · "}
                {PROVIDERS[p.provider]?.label ?? p.provider}
                {p.status === "OK" ? ` (${p.count})` : p.status === "DISABLED" ? " (not configured)" : " (unavailable)"}
              </span>
            ))}
          </p>
        </div>
        <PlayAllButton songs={songs} />
      </div>

      {active.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
          {active.map((k) => (
            <Link key={k} href={hrefWith(q, filters, { [k]: undefined })} className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-semibold">
              {FILTER_LABELS[k]}: {k === "provider" ? PROVIDERS[filters[k] as ProviderId].label : filters[k]} <CloseIcon size={12} />
            </Link>
          ))}
          <Link href={hrefWith(q, {}, {})} className="rounded-full px-3 py-1 text-xs text-white/60 ring-1 ring-white/20 hover:text-white">Clear all</Link>
        </div>
      )}

      <details className="group mt-4 rounded-xl bg-surface-2 ring-1 ring-white/5 open:pb-3" open={active.length === 0 ? undefined : true}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-white/80">
          <FilterIcon size={16} /> Filters
        </summary>
        <div className="grid gap-4 px-4 md:grid-cols-2 xl:grid-cols-4">
          <FacetGroup title="Singer" facets={facets.singers} make={(v) => hrefWith(q, filters, { singer: v })} selected={filters.singer} />
          <FacetGroup title="Movie / Album" facets={facets.movies} make={(v) => hrefWith(q, filters, { movie: v })} selected={filters.movie} />
          <FacetGroup title="Year" facets={[...facets.years].sort((a, b) => Number(b.value) - Number(a.value))} make={(v) => hrefWith(q, filters, { year: v })} selected={filters.year} />
          <FacetGroup title="Provider" facets={facets.providers} make={(v) => hrefWith(q, filters, { provider: v })} selected={filters.provider} label={(v) => PROVIDERS[v as ProviderId]?.label ?? v} />
        </div>
      </details>

      <AdSlot slot="search-top" className="mt-4" />

      <div className="mt-4">
        <SongList songs={songs} />
      </div>
      <div ref={sentinel} className="flex h-16 items-center justify-center text-white/50">
        {loading && <Spinner />}
        {!hasMore && songs.length > 0 && <span className="text-xs">That&apos;s everything we found.</span>}
      </div>
    </div>
  );
}

function FacetGroup({ title, facets, make, selected, label = (v) => v }: {
  title: string; facets: Facet[]; make: (value: string) => string; selected?: string; label?: (v: string) => string;
}) {
  if (facets.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {facets.slice(0, 10).map((f) => (
          <Link
            key={f.value}
            href={make(f.value)}
            aria-current={selected === f.value ? "true" : undefined}
            className={`max-w-full truncate rounded-full px-2.5 py-1 text-xs ring-1 transition ${selected === f.value ? "bg-brand ring-brand" : "ring-white/15 hover:ring-white/40"}`}
          >
            {label(f.value)} <span className="text-white/40">{f.count}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
