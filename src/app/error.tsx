"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center space-y-3">
      <h1 className="text-xl font-bold text-white">Something went wrong</h1>
      <p className="text-sm text-slate-400">This page did not load properly. Trying again usually fixes it.</p>
      <button
        onClick={reset}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        Try again
      </button>
    </div>
  );
}
