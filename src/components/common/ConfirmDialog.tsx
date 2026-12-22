"use client";

import type { ReactNode } from "react";
import { AlertTriangle, type LucideIcon } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

type ConfirmDialogDetail = {
  label: string;
  value: ReactNode;
};

type ConfirmDialogProps = {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  tone?: "primary" | "warning" | "destructive";
  eyebrow?: string;
  icon?: LucideIcon;
  details?: ConfirmDialogDetail[];
  consequence?: string;
  pending?: boolean;
};

export function ConfirmDialog({
  trigger,
  title,
  description,
  onConfirm,
  confirmLabel = "Continue",
  cancelLabel = "Cancel",
  destructive = false,
  tone,
  eyebrow = "Please confirm",
  icon: Icon = AlertTriangle,
  details = [],
  consequence,
  pending = false,
  open,
  onOpenChange,
}: ConfirmDialogProps) {
  const resolvedTone = tone ?? (destructive ? "destructive" : "primary");
  const toneStyles = {
    primary: {
      icon: "bg-primary/10 text-primary ring-primary/15",
      glow: "from-primary/[0.12] via-primary/[0.025] to-transparent",
      eyebrow: "text-primary",
      consequence: "border-primary/15 bg-primary/[0.045] text-foreground",
      action: "",
    },
    warning: {
      icon: "bg-amber-100 text-amber-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
      glow: "from-amber-500/[0.14] via-amber-500/[0.025] to-transparent",
      eyebrow: "text-amber-700 dark:text-amber-300",
      consequence: "border-amber-200/80 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
      action: "bg-amber-600 text-white hover:bg-amber-700",
    },
    destructive: {
      icon: "bg-rose-100 text-rose-700 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30",
      glow: "from-rose-500/[0.14] via-rose-500/[0.025] to-transparent",
      eyebrow: "text-rose-700 dark:text-rose-300",
      consequence: "border-rose-200/80 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200",
      action: "bg-rose-600 text-white hover:bg-rose-700",
    },
  }[resolvedTone];

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}

      <AlertDialogContent className="max-w-[470px] gap-0 overflow-hidden border-border/80 p-0">
        <div className={cn("relative border-b border-border/60 bg-gradient-to-br px-6 pb-5 pt-6", toneStyles.glow)}>
          <div className="pointer-events-none absolute right-0 top-0 size-36 -translate-y-1/2 translate-x-1/3 rounded-full bg-primary/10 blur-3xl dark:bg-primary/20" />
          <div className="relative flex items-start gap-4">
            <div className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-1", toneStyles.icon)}>
              <Icon className="size-5" aria-hidden="true" />
            </div>

            <AlertDialogHeader className="gap-1.5 pt-0.5 text-left">
              <p className={cn("text-[11px] font-bold uppercase tracking-[0.16em]", toneStyles.eyebrow)}>{eyebrow}</p>
              <AlertDialogTitle className="text-xl leading-tight">{title}</AlertDialogTitle>
              <AlertDialogDescription className="max-w-sm leading-5">{description}</AlertDialogDescription>
            </AlertDialogHeader>
          </div>
        </div>

        {(details.length > 0 || consequence) && (
          <div className="space-y-3 bg-background px-6 py-5">
            {details.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {details.map((detail) => (
                  <div key={detail.label} className="rounded-xl border border-border/70 bg-muted/25 px-3.5 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{detail.label}</p>
                    <div className="mt-1 truncate text-sm font-semibold text-foreground">{detail.value}</div>
                  </div>
                ))}
              </div>
            )}

            {consequence && (
              <div className={cn("flex gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-5", toneStyles.consequence)}>
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p>{consequence}</p>
              </div>
            )}
          </div>
        )}

        <AlertDialogFooter className="border-t border-border/60 bg-muted/[0.3] px-6 py-4">
          <AlertDialogCancel type="button" className="min-w-24" disabled={pending}>
            {cancelLabel}
          </AlertDialogCancel>

          <AlertDialogAction
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={cn("min-w-28", toneStyles.action)}
          >
            {pending ? "Please wait…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
