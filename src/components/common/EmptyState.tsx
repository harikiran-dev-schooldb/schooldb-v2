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
    <div className="rounded-2xl border border-dashed border-primary/25 bg-card px-5 py-9 text-center sm:px-8 sm:py-12">
      <div className="mx-auto flex max-w-md flex-col items-center">
        {icon && (
          <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            {icon}
          </div>
        )}

        <h2 className="mt-3.5 text-base font-extrabold tracking-tight text-foreground sm:text-lg">
          {title}
        </h2>

        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          {description}
        </p>

        {action && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
