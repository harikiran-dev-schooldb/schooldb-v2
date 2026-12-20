import type { ReactNode } from "react";

type Props = {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
};

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: Props) {
  return (
    <header className="workspace-page-header flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border/60 pb-3.5">
      <div className="min-w-0 flex-1 basis-56">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
            {eyebrow}
          </p>
        )}

        <h1 className="wrap-break-word text-xl leading-tight font-extrabold tracking-[-0.025em] text-foreground sm:text-2xl">
          {title}
        </h1>

        {description && (
          <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}
