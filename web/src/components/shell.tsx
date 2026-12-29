"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import {
  ClockIcon,
  DiscIcon,
  ExploreIcon,
  GenresIcon,
  HeartIcon,
  ListIcon,
  MicIcon,
  MusicIcon,
  PlusIcon,
  SearchIcon,
} from "@/components/ui/icons";
import { SargamLogo } from "@/components/ui/logo";
import { BRAND, TAGLINE } from "@/lib/brand";
import { library, useLibrary } from "@/lib/library";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

const MENU: { href: string; label: string; Icon: Icon }[] = [
  { href: "/", label: "Explore", Icon: ExploreIcon },
  { href: "/categories", label: "Genres", Icon: GenresIcon },
  { href: "/artists", label: "Artists", Icon: MicIcon },
  { href: "/albums", label: "Albums", Icon: DiscIcon },
  { href: "/category/karaoke", label: "Karaoke", Icon: MusicIcon },
];

const LIBRARY: { href: string; label: string; Icon: Icon }[] = [
  { href: "/library/recent", label: "Recent", Icon: ClockIcon },
  { href: "/library/favorites", label: "Favourites", Icon: HeartIcon },
  { href: "/library/artists", label: "Favourite Artists", Icon: MicIcon },
  { href: "/library", label: "Playlists", Icon: ListIcon },
];

function NavItem({ href, label, Icon, active }: { href: string; label: string; Icon: Icon; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? "text-brand" : "text-white/65 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon size={18} />
      {label}
      {active && <span className="absolute -right-4 top-1/2 h-7 w-1 -translate-y-1/2 rounded-l bg-brand" />}
    </Link>
  );
}

function Heading({ children }: { children: string }) {
  return <p className="mb-2 mt-6 px-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-white/40">{children}</p>;
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { playlists } = useLibrary();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  const create = () => {
    const name = window.prompt("Playlist name");
    if (name) router.push(`/playlist/${library.createPlaylist(name)}`);
  };

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden border-r border-white/5 bg-surface-1 pb-24 pl-4 pr-4 pt-6 lg:flex" aria-label="Main navigation">
      <Link href="/" className="mb-4 flex flex-col items-center gap-1.5 rounded-xl px-3 py-2 text-center hover:bg-white/[0.03]" aria-label={`${BRAND} – ${TAGLINE}`}>
        <SargamLogo size={40} aria-hidden="true" />
        <span className="text-xl font-bold tracking-tight">{BRAND}</span>
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand-bright">{TAGLINE}</span>
      </Link>

      <Heading>Menu</Heading>
      <nav className="space-y-0.5">{MENU.map((m) => <NavItem key={m.href} {...m} active={isActive(m.href)} />)}</nav>

      <Heading>Library</Heading>
      <nav className="space-y-0.5">{LIBRARY.map((m) => <NavItem key={m.href} {...m} active={pathname === m.href} />)}</nav>

      <Heading>Playlist</Heading>
      <button onClick={create} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/65 hover:bg-white/5 hover:text-white">
        <span className="grid size-[18px] place-items-center rounded bg-white/15"><PlusIcon size={12} /></span>
        Create Playlist
      </button>
      <ul className="mt-0.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {playlists.map((p) => (
          <li key={p.id}>
            <Link
              href={`/playlist/${p.id}`}
              className={`flex items-center gap-3 truncate rounded-lg px-3 py-2 text-sm ${pathname === `/playlist/${p.id}` ? "text-brand" : "text-white/65 hover:bg-white/5 hover:text-white"}`}
            >
              <DiscIcon size={16} className="shrink-0" />
              <span className="truncate">{p.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-[11px] leading-snug text-white/45">
        No account needed. Your library is saved in this browser.
      </p>
    </aside>
  );
}

const MOBILE: { href: string; label: string; Icon: Icon }[] = [
  { href: "/", label: "Explore", Icon: ExploreIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/categories", label: "Genres", Icon: GenresIcon },
  { href: "/library", label: "Library", Icon: ListIcon },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex h-14 items-stretch justify-around border-t border-white/10 bg-surface-1 md:hidden" aria-label="Mobile navigation">
      {MOBILE.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] ${active ? "text-brand" : "text-white/55"}`}>
            <Icon size={20} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

const TABS = [
  { href: "/", label: "Music" },
  { href: "/charts", label: "Charts" },
  { href: "/categories#decades", label: "Decades" },
];

export function TopTabs() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-6 md:flex" aria-label="Sections">
      {TABS.map((t) => {
        const active = t.href === pathname;
        return (
          <Link key={t.href} href={t.href} className={`text-sm font-medium transition ${active ? "text-brand" : "text-white/60 hover:text-white"}`}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
