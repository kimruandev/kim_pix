import type { ReactNode } from "react";

export function PageTitle({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-white md:text-4xl">{title}</h1>
        {children && <p className="mt-2 text-ink-400">{children}</p>}
      </div>
      {action}
    </div>
  );
}
