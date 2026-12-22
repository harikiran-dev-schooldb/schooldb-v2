"use client";

import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  value?: string;
  placeholder?: string;
  onSearch?: (value: string) => void;
};

export function DataGridSearch({
  placeholder = "Search records...",
  onSearch,
  value,
}: Props) {
  return (
    <div className="relative w-full sm:w-80">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

      <Input
        type="search"
        value={value ?? ""}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => onSearch?.(event.target.value)}
        className="h-11 rounded-xl pl-10 pr-12 sm:h-10 sm:pr-10 [&::-webkit-search-cancel-button]:hidden"
      />

      {value && onSearch ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Clear search"
          onClick={() => onSearch("")}
          className="absolute right-0 top-1/2 size-11 -translate-y-1/2 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground sm:right-1 sm:size-8"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
