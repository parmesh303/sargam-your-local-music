import Link from "next/link";
import { SargamLogo } from "@/components/ui/logo";
import { LiveStats } from "@/components/live-stats";
import { SLOGAN, TAGLINE } from "@/lib/brand";

const LINKS = [
  { href: "/", label: "Explore" },
  { href: "/charts", label: "Charts" },
  { href: "/categories", label: "Genres" },
  { href: "/category/karaoke", label: "Karaoke" },
  { href: "/artists", label: "Artists" },
  { href: "/library", label: "Your Library" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
];

export function SiteFooter() {
  return (
    // Bottom padding keeps the footer clear of the fixed player bar and mobile nav.
    <footer className="mt-10 border-t border-white/5 px-4 pb-44 pt-8 text-sm text-white/50 md:px-8 md:pb-28">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-white">
            <SargamLogo size={26} aria-hidden="true" />
            Sargam<sup className="text-[10px] font-normal">™</sup>
          </Link>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-bright">{TAGLINE}</p>
          <p className="mt-1 text-sm font-medium text-white/80">{SLOGAN}</p>
          <p className="mt-2 text-xs leading-relaxed">
            Discover Hindi and Bollywood music from every era. Songs play through official YouTube Music, Spotify and Apple Music players.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>
          ))}
        </nav>
      </div>

      <div className="mt-6">
        <LiveStats />
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-white/5 pt-6 text-xs md:flex-row md:items-center md:justify-between">
        <p>
          © 2026 Sargam<sup>™</sup>. All rights reserved. Sargam and its logo are trademarks of <span className="font-semibold text-brand">PP Studios</span>.
        </p>
        <p>
          Designed &amp; developed by{" "}
          <a
            href="https://www.linkedin.com/in/parmeshwarpawar303/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline-offset-4 hover:underline"
            aria-label="Parmesh on LinkedIn (opens in a new tab)"
          >
            Parmesh
          </a>
        </p>
      </div>
      <p className="mt-3 text-[11px] text-white/35">
        YouTube, YouTube Music, Spotify and Apple Music are trademarks of their respective owners. Sargam does not host or
        download any audio; all songs and artwork belong to their rights holders.
      </p>
    </footer>
  );
}
