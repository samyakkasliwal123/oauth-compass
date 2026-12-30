"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { OAuthGuide } from "@/types/guide";
import { addRecent } from "@/lib/recent";
import { buildSharePath } from "@/lib/share-link";
import {
  Sparkles,
  Compass,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Globe,
  Lock,
  Palette,
  Users,
} from "lucide-react";

type WorkflowStageId = "searching" | "reviewing" | "generating" | "completed";

type ServerEvent =
  | { type: "progress"; stage: WorkflowStageId; message: string }
  | { type: "done"; guide: OAuthGuide; saved: boolean }
  | { type: "error"; error: string };

/** Reads the server's progress events and returns the finished guide. */
async function readResult(body: ReadableStream<Uint8Array>, onProgress: (stage: WorkflowStageId, message: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const raw of events) {
      if (!raw.startsWith("data: ")) continue;
      const event = JSON.parse(raw.slice(6)) as ServerEvent;
      if (event.type === "error") throw new Error(event.error);
      if (event.type === "done") return event;
      onProgress(event.stage, event.message);
    }
  }
  throw new Error("The connection closed before the guide was finished. Please try again.");
}

interface StageConfig {
  id: WorkflowStageId;
  label: string;
  description: string;
}

const WORKFLOW_STAGES: StageConfig[] = [
  {
    id: "searching",
    label: "Finding documentation",
    description: "Looking for the provider's own OAuth pages",
  },
  {
    id: "reviewing",
    label: "Sorting the evidence",
    description: "Separating official pages from secondary ones",
  },
  {
    id: "generating",
    label: "Writing the guide",
    description: "Building the checklist and marking what is unconfirmed",
  },
  {
    id: "completed",
    label: "Done",
    description: "Opening your guide",
  },
];

/** Turns a search such as "asana" or "asana.com" into form values. */
function fromQuery(query: string): { name: string; website: string } {
  const q = query.trim();
  if (!q) return { name: "", website: "" };
  if (!/^https?:\/\//i.test(q) && !/^\S+\.[a-z]{2,}/i.test(q)) return { name: q, website: "" };
  const host = q.replace(/^https?:\/\//i, "").split("/")[0];
  const name = host.replace(/^(www|api|app|docs|developers?)\./i, "").split(".")[0];
  return { name: name.charAt(0).toUpperCase() + name.slice(1), website: q };
}

export function GenerateGuideForm({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const initial = fromQuery(initialQuery);

  // Form inputs
  const [appName, setAppName] = useState(initial.name);
  const [appWebsite, setAppWebsite] = useState(initial.website);
  const [userGoal, setUserGoal] = useState("");
  const [intendedAudience, setIntendedAudience] = useState<"personal" | "internal" | "public">("internal");
  const [brandingRequirement, setBrandingRequirement] = useState<
    "provider_branding_acceptable" | "own_branding_required"
  >("provider_branding_acceptable");

  // Workflow states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStage, setActiveStage] = useState<WorkflowStageId>("searching");
  const [completedStages, setCompletedStages] = useState<Set<WorkflowStageId>>(new Set());
  const [liveMessage, setLiveMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !appWebsite.trim()) return;

    setIsSubmitting(true);
    setErrorMessage("");
    setActiveStage("searching");
    setCompletedStages(new Set());
    setLiveMessage("Starting...");

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          appName: appName.trim(),
          appWebsite: appWebsite.trim(),
          userGoal: userGoal.trim(),
          intendedAudience,
          brandingRequirement,
        }),
      });

      if (!response.ok || !response.body) {
        const problem = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(problem?.error ?? "The server did not respond properly. Please try again.");
      }

      const order: WorkflowStageId[] = ["searching", "reviewing", "generating"];
      const { guide, saved } = await readResult(response.body, (stage, message) => {
        setLiveMessage(message);
        setActiveStage(stage);
        setCompletedStages(new Set(order.slice(0, order.indexOf(stage))));
      });

      setCompletedStages(new Set([...order, "completed"]));
      setLiveMessage("Your guide is ready.");
      const path = saved ? `/guides/${guide.id}` : await buildSharePath(guide);
      addRecent({ id: guide.id, appName: guide.appName, goal: guide.intendedUseCase, path });
      router.push(path);
    } catch (err) {
      setIsSubmitting(false);
      setErrorMessage(
        err instanceof TypeError || !(err instanceof Error)
          ? "We could not reach the server. Check your connection and try again."
          : err.message
      );
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 shadow-xl">
      {isSubmitting ? (
        /* Progress view with real server stage tracking */
        <div className="py-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <Compass className="h-6 w-6 animate-spin" />
            </div>
            <h3 className="text-base font-bold text-white">Building your {appName} guide</h3>
            <p className="text-xs text-indigo-300 font-medium min-h-4" role="status">{liveMessage}</p>
          </div>

          {/* Workflow Stages List */}
          <div className="space-y-3 pt-4 border-t border-slate-800 max-w-md mx-auto">
            {WORKFLOW_STAGES.map((stage) => {
              const isDone = completedStages.has(stage.id);
              const isCurrent = activeStage === stage.id && !isDone;

              return (
                <div
                  key={stage.id}
                  className={`flex items-start gap-3.5 text-xs p-3 rounded-xl border transition-all ${
                    isDone
                      ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
                      : isCurrent
                      ? "border-indigo-500/40 bg-indigo-950/40 text-white font-medium"
                      : "border-slate-800/50 bg-slate-950/30 text-slate-500"
                  }`}
                >
                  <div className="mt-0.5">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : isCurrent ? (
                      <RefreshCw className="h-4 w-4 text-indigo-400 animate-spin shrink-0" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border border-slate-700 shrink-0" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-semibold">{stage.label}</div>
                    <div className="text-[11px] text-slate-400">{stage.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Submission Form */
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMessage && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-xs text-rose-300 flex items-start gap-3">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <strong className="font-semibold text-rose-200">We could not build that guide</strong>
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {/* App Name and Website Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="appName" className="text-xs font-semibold text-slate-200">App Name *</label>
              <input
                type="text"
                required
                id="appName"
                minLength={2}
                maxLength={100}
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="e.g. Linear, Strava, Asana, Stripe"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="appWebsite" className="text-xs font-semibold text-slate-200 flex items-center justify-between">
                <span>App Website *</span>
                <span className="text-[10px] text-slate-500 font-normal">Public sites only</span>
              </label>
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  required
                  id="appWebsite"
                  maxLength={300}
                  value={appWebsite}
                  onChange={(e) => setAppWebsite(e.target.value)}
                  placeholder="e.g. https://linear.app or strava.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* AI Agent Capability Goal */}
          <div className="space-y-1.5">
            <label htmlFor="userGoal" className="text-xs font-semibold text-slate-200">
              What should your AI agent do? *
            </label>
            <textarea
              rows={2}
              required
              id="userGoal"
              maxLength={500}
              value={userGoal}
              onChange={(e) => setUserGoal(e.target.value)}
              placeholder="e.g. Read workspace files, create issue tickets from customer chats, or send notifications..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Intended Audience and Branding Requirements */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="intendedAudience" className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-indigo-400" />
                <span>Who will use it?</span>
              </label>
              <select
                id="intendedAudience"
                value={intendedAudience}
                onChange={(e) => setIntendedAudience(e.target.value as typeof intendedAudience)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="personal">Just me</option>
                <option value="internal">My own team</option>
                <option value="public">Customers outside my company</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brandingRequirement" className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-indigo-400" />
                <span>Consent screen name</span>
              </label>
              <select
                id="brandingRequirement"
                value={brandingRequirement}
                onChange={(e) => setBrandingRequirement(e.target.value as typeof brandingRequirement)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="provider_branding_acceptable">
                  Another name on the consent screen is fine (fastest)
                </option>
                <option value="own_branding_required">
                  It must show my own name
                </option>
              </select>
            </div>
          </div>

          {/* Security & Data Privacy Notice */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 text-[11px] text-slate-400 flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-300">Privacy: </strong>
              Your app name, website and goal are sent to search and AI services to build the guide. Never enter passwords, client secrets or customer data here.
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !appName.trim() || !appWebsite.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Sparkles className="h-4 w-4" />
            <span>Build my guide</span>
          </button>
        </form>
      )}
    </div>
  );
}

