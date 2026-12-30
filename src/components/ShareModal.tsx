"use client";

import { useState } from "react";
import { Check, Copy, Download, Printer, Share2 } from "lucide-react";
import { OAuthGuide } from "@/types/guide";
import { generateGuideMarkdown } from "@/lib/utils";
import { Modal } from "./Modal";

interface ShareModalProps {
  guide: OAuthGuide;
  sharePath: string;
  onClose: () => void;
}

export function ShareModal({ guide, sharePath, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState<"link" | "markdown" | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const guideUrl = `${window.location.origin}${sharePath}`;

  const copy = async (what: "link" | "markdown") => {
    try {
      await navigator.clipboard.writeText(what === "link" ? guideUrl : generateGuideMarkdown(guide));
      setCopyFailed(false);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopyFailed(true);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([generateGuideMarkdown(guide)], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${guide.slug}-oauth-setup-guide.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const print = () => {
    onClose();
    setTimeout(() => window.print(), 50);
  };

  const optionClass =
    "flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-slate-200 hover:bg-slate-700 transition-colors";

  return (
    <Modal title="Share this guide" icon={<Share2 className="h-5 w-5 text-indigo-400" />} onClose={onClose}>
      <p className="text-xs text-slate-300 leading-relaxed">
        Anyone with this link can read the <strong className="text-white">{guide.appName}</strong> guide. No account
        needed.
        {sharePath.includes("#") && " The link is long because it contains the whole guide, including the goal you typed."}
      </p>

      <div className="space-y-1.5">
        <label htmlFor="guide-link" className="text-xs font-semibold text-slate-300">
          Guide link
        </label>
        <div className="flex items-center gap-2">
          <input
            id="guide-link"
            type="text"
            readOnly
            value={guideUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            onClick={() => copy("link")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            {copied === "link" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied === "link" ? "Copied" : "Copy link"}
          </button>
        </div>
        {copyFailed && (
          <p role="alert" className="text-xs text-amber-400">
            Your browser blocked copying. Select the link and copy it, or use Download.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-4 text-xs sm:grid-cols-3">
        <button onClick={() => copy("markdown")} className={optionClass}>
          {copied === "markdown" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          {copied === "markdown" ? "Copied" : "Copy Markdown"}
        </button>
        <button onClick={download} className={optionClass}>
          <Download className="h-4 w-4" />
          Download .md
        </button>
        <button onClick={print} className={optionClass}>
          <Printer className="h-4 w-4" />
          Print or PDF
        </button>
      </div>
    </Modal>
  );
}
