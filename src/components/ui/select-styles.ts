/**
 * Shared trigger styling for Radix Select and searchable comboboxes.
 * Keep the same silhouette across SchoolDB form controls.
 */
export const selectTriggerClasses = [
  "group flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 sm:h-10",
  "text-base font-medium text-foreground shadow-[0_1px_2px_rgb(11_18_32/0.05)] outline-none transition-[border-color,box-shadow,background-color] duration-150 sm:text-sm",
  "hover:border-primary/25",
  "focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15",
  "data-[state=open]:border-primary data-[state=open]:ring-4 data-[state=open]:ring-primary/15",
  "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/15",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");
