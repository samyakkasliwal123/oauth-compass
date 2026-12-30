"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OAuthGuide } from "@/types/guide";
import { decodeGuide, SHARED_GUIDE_PATH } from "@/lib/share-link";
import { GuideView } from "./GuideView";

type State = { status: "loading" } | { status: "invalid" } | { status: "ready"; guide: OAuthGuide; path: string };

/** Opens a guide stored inside the link itself (everything after the # sign). */
export function SharedGuide() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let current = 0;
    const load = async () => {
      const run = ++current;
      const encoded = window.location.hash.slice(1);
      const guide = await decodeGuide(encoded);
      if (run !== current) return;
      setState(guide ? { status: "ready", guide, path: `${SHARED_GUIDE_PATH}#${encoded}` } : { status: "invalid" });
      if (guide) document.title = `${guide.appName} OAuth setup guide | OAuth Compass`;
    };
    void load();
    window.addEventListener("hashchange", load);
    return () => {
      current = -1;
      window.removeEventListener("hashchange", load);
    };
  }, []);

  if (state.status === "ready") {
    return <GuideView key={state.guide.id} guide={state.guide} sharePath={state.path} />;
  }
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center space-y-3">
      {state.status === "loading" ? (
        <p className="text-sm text-slate-400" role="status">
          Opening guide...
        </p>
      ) : (
        <>
          <h1 className="text-xl font-bold text-white">This guide link is incomplete</h1>
          <p className="text-sm text-slate-400">
            Part of the link may have been cut off when it was copied. Ask for the full link, or make a new guide.
          </p>
          <Link
            href="/generate"
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Make a guide
          </Link>
        </>
      )}
    </div>
  );
}
