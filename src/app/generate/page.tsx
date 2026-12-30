import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { GenerateGuideForm } from "@/components/GenerateGuideForm";

export const metadata: Metadata = {
  title: "Make an OAuth setup guide | OAuth Compass",
};

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export default async function GenerateGuidePage({ searchParams }: Props) {
  const { q } = await searchParams;
  const initialQuery = (typeof q === "string" ? q : "").slice(0, 200);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            For apps we have not covered yet
          </div>
          <h1 className="text-3xl font-extrabold text-white">Make a guide for another app</h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            Tell us the app and what your agent should do. We look for the official documentation, build a checklist and mark anything we could not confirm.
          </p>
        </div>

        <GenerateGuideForm key={initialQuery} initialQuery={initialQuery} />

        {/* Quick Example Links */}
        <div className="text-center space-y-2 text-xs text-slate-400">
          <p>Or open a guide we have already checked:</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {["Slack", "Notion", "Google Drive", "HubSpot", "GitHub", "Linear", "Discord", "Salesforce"].map((name) => (
              <Link
                key={name}
                href={`/apps/${name.toLowerCase().replace(/\s+/g, "-")}`}
                className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1 hover:text-white hover:border-slate-700 transition-colors"
              >
                {name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
