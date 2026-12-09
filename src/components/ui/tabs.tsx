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
        "inline-flex min-h-12 items-center gap-1 rounded-xl border border-border bg-muted/70 p-1",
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
        "inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-sm font-semibold",
        "text-muted-foreground transition-colors duration-150",
        "hover:text-foreground",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10",
        "disabled:pointer-events-none disabled:opacity-50",
        "data-[state=active]:bg-card data-[state=active]:text-foreground",
        "data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-border",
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
