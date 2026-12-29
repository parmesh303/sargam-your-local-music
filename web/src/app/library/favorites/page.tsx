import type { Metadata } from "next";
import { FavoritesView } from "@/components/library-views";

export const metadata: Metadata = { title: "Favourites", robots: { index: false } };

export default function FavoritesPage() {
  return <FavoritesView />;
}
