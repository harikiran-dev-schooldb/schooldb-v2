import { Loader2 } from "lucide-react";

type LoadingProps = {
  text?: string;
};

export function Loading({ text = "Loading..." }: LoadingProps) {
  return (
    <div role="status" className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-border/70 bg-card/75 px-5 py-10 text-center">
      <div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm font-medium text-muted-foreground">{text}</p>
    </div>
  );
}
