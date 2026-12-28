"use client";

import { useEffect, useId, useState } from "react";

import { Check, ChevronDown, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { useFieldAccessibility } from "@/components/common/forms/form-field-context";

import { selectTriggerClasses } from "@/components/ui/select-styles";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type RemoteComboboxOption = {
  id: string;
  label: string;
};

type OptionSource =
  | { url: string; options?: never }
  | { url?: never; options: RemoteComboboxOption[] };

type Props = OptionSource & {
  value?: string;

  disabled?: boolean;

  placeholder?: string;

  ariaLabel?: string;
  id?: string;
  ariaInvalid?: boolean;

  searchPlaceholder?: string;

  emptyMessage?: string;

  triggerClassName?: string;

  onChange: (value: string) => void;
};

export function RemoteCombobox(props: Props) {
  // Reset in-flight and resolved choices when a dependent field changes the source.
  return <RemoteComboboxContent key={props.url ?? "local-options"} {...props} />;
}

function RemoteComboboxContent({
  url,
  options: suppliedOptions,
  value,
  disabled,
  placeholder = "Select...",
  ariaLabel,
  id,
  ariaInvalid,
  searchPlaceholder = "Search...",
  emptyMessage = "No records found.",
  triggerClassName,
  onChange,
}: Props) {
  const field = useFieldAccessibility();
  const [open, setOpen] = useState(false);
  const listboxId = `remote-combobox-${useId().replaceAll(":", "")}`;

  const [request, setRequest] = useState<{ url: string; attempt: number; options: RemoteComboboxOption[]; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    const requestUrl = url;
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch(requestUrl, { signal: controller.signal, cache: "no-store" });
        const result = await res.json();
        if (!res.ok || result.success !== true || !Array.isArray(result.data)) throw new Error("Options unavailable");
        if (!controller.signal.aborted) {
          setRequest({ url: requestUrl, attempt, options: result.data, failed: false });
        }
      } catch {
        if (!controller.signal.aborted) setRequest({ url: requestUrl, attempt, options: [], failed: true });
      }
    }

    void load();
    return () => controller.abort();
  }, [url, attempt]);

  const current = request?.url === url && request?.attempt === attempt ? request : null;
  const visibleOptions = suppliedOptions ?? current?.options ?? [];
  const isLoading = !!url && !current;
  const failed = !!url && current?.failed === true;

  const selected = visibleOptions.find((x) => x.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          {...field}
          aria-invalid={ariaInvalid ?? field["aria-invalid"]}
          aria-label={ariaLabel ?? (field["aria-labelledby"] ? undefined : placeholder)}
          aria-expanded={open}
          aria-busy={isLoading}
          aria-controls={open && !failed ? listboxId : undefined}
          aria-haspopup="listbox"
          disabled={disabled}
          className={cn(selectTriggerClasses, "cursor-pointer text-left", triggerClassName)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground/70")}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "ml-2 size-4 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[220px] max-w-[calc(100vw-2rem)] rounded-xl p-1"
      >
        {failed ? (
          <div role="alert" className="p-3 text-sm text-muted-foreground">Could not load options. <button type="button" className="ml-1 min-h-11 font-semibold text-primary underline underline-offset-2" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>
        ) : <Command shouldFilter>
          <CommandInput placeholder={searchPlaceholder} aria-label={searchPlaceholder} />

          <CommandList id={listboxId}>
            {isLoading ? (
              <div role="status" className="flex min-h-16 items-center justify-center gap-2 p-3 text-sm text-muted-foreground">
                <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Loading options…
              </div>
            ) : (
              <>
                <CommandEmpty>{emptyMessage}</CommandEmpty>

                <CommandGroup>
                  {visibleOptions.map((option) => (
                    <CommandItem
                      key={option.id}
                      value={option.id}
                      keywords={[option.label]}
                      className="min-h-11 gap-2 px-2.5 sm:min-h-9 [&>svg:last-child]:hidden"
                      onSelect={() => {
                        onChange(option.id);

                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "size-4 shrink-0 text-primary",
                          value === option.id ? "opacity-100" : "opacity-0",
                        )}
                      />

                      <span className="min-w-0 flex-1 break-words">{option.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>}
      </PopoverContent>
    </Popover>
  );
}
