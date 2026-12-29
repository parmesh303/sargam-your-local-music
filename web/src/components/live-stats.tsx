"use client";

import { useEffect, useState } from "react";
import { usePlayer } from "@/components/player/player-context";

interface Stats {
  online: number;
  listening: number;
  visits: number;
}

const VISITOR_KEY = "sargam.visitor";
const VISIT_COUNTED_KEY = "sargam.visit-counted";
const HEARTBEAT_MS = 30_000;
const fmt = new Intl.NumberFormat("en-IN");

/** Anonymous random id so several tabs from one browser count as one listener. */
function visitorId(): string {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

export function LiveStats() {
  const {
    state: { playing },
  } = usePlayer();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let cancelled = false;
    const beat = async () => {
      // One visit per browser session (sessionStorage clears when the tab/browser closes).
      const newVisit = sessionStorage.getItem(VISIT_COUNTED_KEY) === null;
      try {
        const res = await fetch("/api/v1/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitorId: visitorId(), listening: playing, newVisit }),
        });
        if (!res.ok) return;
        if (newVisit) sessionStorage.setItem(VISIT_COUNTED_KEY, "1");
        const data = (await res.json()) as Stats;
        if (!cancelled) setStats(data);
      } catch {
        // Keep showing the last known numbers while offline.
      }
    };
    void beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [playing]);

  if (!stats) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
      <span className="flex items-center gap-2">
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
        </span>
        <span>
          <strong className="font-semibold text-white">{fmt.format(stats.online)}</strong> online now
        </span>
      </span>
      <span>
        <strong className="font-semibold text-white">{fmt.format(stats.listening)}</strong> listening
      </span>
      <span>
        <strong className="font-semibold text-white">{fmt.format(stats.visits)}</strong> total visits
      </span>
    </div>
  );
}
