import type { ReactNode } from "react";

interface PlaceholderProps {
  owner: string;
  /** The file to edit, relative to the repository root. */
  file: string;
  /** What the finished page needs, from the system plan. */
  todo: string[];
  children?: ReactNode;
}

/** Marks a part that a group member still has to build. Delete it once the page is done. */
export function Placeholder({ owner, file, todo, children }: PlaceholderProps) {
  return (
    <section className="rounded-md border-2 border-dashed border-green-deep/60 bg-paper p-5">
      <h2 className="text-lg font-bold">For {owner} to build</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {todo.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-soft">
        Edit <code className="break-all">{file}</code>
      </p>
      {children && <div className="mt-5 border-t border-rule pt-5">{children}</div>}
    </section>
  );
}
