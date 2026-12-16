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
    <header className="workspace-page-header flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-border/60 pb-3">
      <div className="min-w-0 flex-1 basis-56">
        {eyebrow && (
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
            {eyebrow}
          </p>
        )}

        <h1 className="wrap-break-word text-2xl leading-tight font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          {title}
        </h1>

        {description && (
          <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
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
