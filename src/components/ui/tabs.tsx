"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

function Tabs(props: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "inline-flex min-h-12 items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-[0_1px_2px_rgb(11_18_32/0.05)] sm:min-h-11",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({
  className,
  disabled,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const hydrated = React.useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      disabled={!hydrated || disabled}
      className={cn(
        "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-xs font-bold sm:min-h-9 sm:px-3 sm:text-[13px]",
        "text-muted-foreground transition-[color,background-color,box-shadow] duration-150",
        "hover:bg-secondary/60 hover:text-secondary-foreground",
        "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15",
        "disabled:pointer-events-none disabled:opacity-50",
        "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
        "data-[state=active]:shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--primary)_60%,transparent)]",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "mt-5 outline-none",
        "focus-visible:ring-4 focus-visible:ring-primary/10",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
