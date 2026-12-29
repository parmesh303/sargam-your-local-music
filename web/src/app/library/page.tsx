import type { Metadata } from "next";
import { LibraryView } from "@/components/library-views";

export const metadata: Metadata = { title: "Your library", robots: { index: false } };

export default function LibraryPage() {
  return <LibraryView />;
}
