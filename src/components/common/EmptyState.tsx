import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-border/90 bg-card/75 px-6 py-12 text-center shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] backdrop-blur-sm sm:px-10 sm:py-16 dark:shadow-none">
      <div className="mx-auto flex max-w-md flex-col items-center">
        {icon && (
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm ring-1 ring-inset ring-primary/15">
            {icon}
          </div>
        )}

        <h2 className="mt-4 text-lg font-bold tracking-tight text-foreground">
          {title}
        </h2>

        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {description}
        </p>

        {action && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
