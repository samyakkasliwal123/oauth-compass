"use client";

import { useEffect, useState } from "react";
import { readRecent, RecentGuide } from "@/lib/recent";

export function RecentGuides() {
  const [guides, setGuides] = useState<RecentGuide[]>([]);

  useEffect(() => {
    // Read after the first paint, because the server cannot see this browser's storage.
    const timer = setTimeout(() => setGuides(readRecent()), 0);
    return () => clearTimeout(timer);
  }, []);

  if (guides.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading">
      <h3 id="recent-heading" className="mb-3 text-sm font-semibold text-slate-300">
        Guides you made on this device
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {guides.map((g) => (
          <li key={g.id}>
            <a
              href={g.path}
              className="block rounded-xl border border-slate-800 bg-slate-900/40 p-3 text-xs hover:border-indigo-500/50"
            >
              <span className="block font-semibold text-white">{g.appName}</span>
              <span className="line-clamp-1 text-slate-400">{g.goal}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
