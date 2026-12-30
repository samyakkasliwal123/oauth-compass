"use client";

import { FormEvent, useState } from "react";
import { ExternalLink, Flag } from "lucide-react";
import { Modal } from "./Modal";

const REPO_URL = "https://github.com/samyakkasliwal123/oauth-compass";

const ISSUE_TYPES = [
  "A documentation link moved or is broken",
  "The provider changed its review policy",
  "A scope name or permission is wrong",
  "The time estimate is wrong",
  "Something else",
];

interface IssueReportModalProps {
  guideName: string;
  onClose: () => void;
}

export function IssueReportModal({ guideName, onClose }: IssueReportModalProps) {
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [details, setDetails] = useState("");

  const openIssue = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      title: `[${guideName}] ${issueType}`,
      body: `**Guide:** ${guideName}\n**Problem:** ${issueType}\n\n${details}`,
    });
    window.open(`${REPO_URL}/issues/new?${params}`, "_blank", "noopener,noreferrer");
    onClose();
  };

  const fieldClass =
    "w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500";

  return (
    <Modal title="Report a problem" icon={<Flag className="h-4 w-4 text-amber-400" />} onClose={onClose}>
      <form onSubmit={openIssue} className="space-y-4 text-xs">
        <p className="text-slate-300">
          This opens a pre-filled public issue on GitHub for the <strong className="text-white">{guideName}</strong>{" "}
          guide. You need a GitHub account to submit it.
        </p>
        <div className="space-y-1.5">
          <label htmlFor="issue-type" className="font-semibold text-slate-300">
            What is wrong?
          </label>
          <select id="issue-type" value={issueType} onChange={(e) => setIssueType(e.target.value)} className={fieldClass}>
            {ISSUE_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="issue-details" className="font-semibold text-slate-300">
            Details, with a link to the official page if you have one
          </label>
          <textarea
            id="issue-details"
            required
            rows={4}
            maxLength={1500}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-300 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500"
          >
            Continue on GitHub <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </Modal>
  );
}
