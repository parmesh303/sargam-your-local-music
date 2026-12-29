"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DiscIcon, MicIcon, MusicIcon, SearchIcon, Spinner } from "@/components/ui/icons";
import { artistHref } from "@/lib/format";
import type { Suggestion } from "@/lib/types";

const MIN_CHARS = 2;

function suggestionHref(s: Suggestion): string {
  if (s.type === "artist") return artistHref(s.text);
  if (s.type === "album") return `/search?q=${encodeURIComponent(s.text)}`;
  const firstArtist = s.subtitle?.split(",")[0]?.trim();
  return `/search?q=${encodeURIComponent(firstArtist ? `${s.text} ${firstArtist}` : s.text)}`;
}

const ICONS = { song: MusicIcon, artist: MicIcon, album: DiscIcon };

export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = pathname === "/search" ? (params.get("q") ?? "") : "";

  const [value, setValue] = useState(urlQuery);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);

  // Keep the input in sync when the URL changes (e.g. back/forward), without an effect.
  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery);
    setValue(urlQuery);
  }

  useEffect(() => {
    const q = value.trim();
    if (q.length < MIN_CHARS || q === urlQuery) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/suggest?q=${encodeURIComponent(q.slice(0, 60))}`, { signal: ctrl.signal });
        if (res.ok) {
          setItems((await res.json()) as Suggestion[]);
          setActive(-1);
        }
      } catch {
        // Aborted or network error: keep previous suggestions.
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value, urlQuery]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const submit = () => {
    if (active >= 0 && items[active]) return go(suggestionHref(items[active]));
    const q = value.trim();
    if (q) go(`/search?q=${encodeURIComponent(q.slice(0, 100))}`);
  };

  const showList = open && value.trim().length >= MIN_CHARS && items.length > 0;

  return (
    <div ref={boxRef} className="relative w-full max-w-xl">
      <form role="search" onSubmit={(e) => (e.preventDefault(), submit())}>
        <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45" />
        <input
          type="search"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, -1));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          maxLength={100}
          placeholder="Search songs, movies, singers, composers…"
          className="h-11 w-full rounded-xl border border-white/10 bg-surface-2 pl-10 pr-10 text-sm outline-none transition placeholder:text-white/40 focus:border-brand/60 focus:ring-2 focus:ring-brand/30"
          role="combobox"
          aria-label="Search Hindi songs"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
        />
        {loading && <Spinner size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40" />}
      </form>

      {showList && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-white/10 bg-surface-3 py-1 shadow-2xl">
          {items.map((s, i) => {
            const Icon = ICONS[s.type];
            return (
              <li
                key={`${s.type}-${s.text}-${i}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(suggestionHref(s))}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${i === active ? "bg-white/10" : ""}`}
              >
                <span className={`relative grid size-9 shrink-0 place-items-center overflow-hidden bg-white/5 ${s.type === "artist" ? "rounded-full" : "rounded"}`}>
                  {s.imageUrl ? <Image src={s.imageUrl} alt="" fill sizes="36px" className="object-cover" /> : <Icon size={16} className="text-white/40" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{s.text}</span>
                  <span className="block truncate text-xs capitalize text-white/50">{s.type === "song" ? `Song · ${s.subtitle ?? ""}` : s.subtitle}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
