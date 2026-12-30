import { Fragment } from "react";

/** Renders `text in backticks` as code. */
export function InlineCode({ children }: { children: string }) {
  return (
    <>
      {children.split(/`([^`]+)`/).map((part, i) =>
        i % 2 ? (
          <code key={i} className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[0.92em] break-words text-indigo-200">
            {part}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
}
