import type { Metadata } from "next";
import { RecentView } from "@/components/library-views";

export const metadata: Metadata = { title: "Recently played", robots: { index: false } };

export default function RecentPage() {
  return <RecentView />;
}
