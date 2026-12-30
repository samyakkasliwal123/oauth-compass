import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center space-y-3">
      <h1 className="text-xl font-bold text-white">We could not find that page</h1>
      <p className="text-sm text-slate-400">The guide may have moved, or the link may be mistyped.</p>
      <Link
        href="/"
        className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        See all guides
      </Link>
    </div>
  );
}
