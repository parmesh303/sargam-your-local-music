import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <p className="text-6xl font-extrabold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-bold">This page hit a wrong note</h1>
      <p className="mt-2 text-white/55">Try searching for a song, movie or singer instead.</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-brand px-5 py-2.5 font-semibold">Back to Explore</Link>
    </div>
  );
}
