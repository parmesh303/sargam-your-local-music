import type { Metadata } from "next";
import { FavoriteArtistsView } from "@/components/library-views";

export const metadata: Metadata = { title: "Favourite artists", robots: { index: false } };

export default function FavoriteArtistsPage() {
  return <FavoriteArtistsView />;
}
