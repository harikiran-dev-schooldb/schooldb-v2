/**
 * Shared trigger styling for Radix Select and searchable comboboxes.
 * Keep the same silhouette across SchoolDB form controls.
 */
export const selectTriggerClasses = [
  "group flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 sm:h-10",
  "text-base font-normal text-foreground shadow-[0_1px_2px_rgb(15_23_42/0.04)] outline-none transition-[border-color,box-shadow,background-color] duration-150 sm:text-sm",
  "hover:border-primary/25",
  "focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10",
  "data-[state=open]:border-primary/50 data-[state=open]:ring-4 data-[state=open]:ring-primary/10",
  "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/15",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");
