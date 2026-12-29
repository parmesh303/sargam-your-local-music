import type { Metadata } from "next";
import { Suspense } from "react";
import { PlaylistView } from "@/components/library-views";

export const metadata: Metadata = { title: "Playlist", robots: { index: false } };

export default function PlaylistPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <PlaylistView params={params} />
    </Suspense>
  );
}
