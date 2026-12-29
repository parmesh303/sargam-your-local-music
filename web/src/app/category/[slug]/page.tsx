import type { Metadata } from "next";
import { Suspense } from "react";
import { AdSlot } from "@/components/ad-slot";
import { EmptyState } from "@/components/cards";
import { PlayAllButton, SongList } from "@/components/songs";
import { getCategory } from "@/lib/api";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const data = await getCategory((await params).slug);
  if (!data) return { title: "Category not found" };
  return {
    title: `${data.category.title} Hindi songs`,
    description: `${data.category.description}. Listen to the best ${data.category.title.toLowerCase()} Hindi and Bollywood songs.`,
    alternates: { canonical: `/category/${data.category.slug}` },
  };
}

export default function CategoryPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: { params: Params }) {
  const { slug } = await params;
  const data = /^[a-z0-9-]{1,40}$/.test(slug) ? await getCategory(slug) : null;
  if (!data) return <EmptyState title="Category not found" />;
  const { category, songs } = data;

  return (
    <div className="space-y-6">
      <header
        className="-mx-4 -mt-6 px-4 pb-8 pt-14 md:-mx-8 md:px-8"
        style={{ background: `linear-gradient(180deg, ${category.color}aa, transparent)` }}
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Category</p>
        <h1 className="text-4xl font-extrabold tracking-tight md:text-6xl">{category.title}</h1>
        <p className="mt-2 text-white/75">{category.description}</p>
        <div className="mt-5"><PlayAllButton songs={songs} /></div>
      </header>
      <AdSlot slot="category-top" />
      <SongList songs={songs} />
    </div>
  );
}
