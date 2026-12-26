"use client";

import { useEffect, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: string; name: string; code: string | null };

type Props = {
  syllabusId?: string;
  value?: string;
  disabled?: boolean;
  allowAll?: boolean;
  triggerClassName?: string;
  onChange: (value: string, option?: Option) => void;
};

export function AcademicBranchSelect({
  syllabusId,
  value,
  disabled,
  allowAll = false,
  triggerClassName,
  onChange,
}: Props) {
  const [options, setOptions] = useState<Option[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const scopeKey = syllabusId || (allowAll ? "__ALL__" : "");

  useEffect(() => {
    let active = true;
    if (!scopeKey) {
      return;
    }
    const url = syllabusId
      ? `/api/v1/academic-branches/options?syllabusId=${encodeURIComponent(syllabusId)}`
      : "/api/v1/academic-branches/options";
    void fetch(url, {
      cache: "no-store",
    })
      .then((response) => response.json())
      .then((result) => {
        if (active && result.success) {
          setOptions(result.data);
          setLoadedFor(scopeKey);
        }
      });
    return () => { active = false; };
  }, [scopeKey, syllabusId]);

  return (
    <Select
      value={scopeKey ? (value || (allowAll ? "ALL" : "")) : ""}
      disabled={disabled || !scopeKey}
      onValueChange={(nextValue) => {
        const normalizedValue = nextValue === "ALL" ? "" : nextValue;
        onChange(
          normalizedValue,
          options.find((option) => option.id === normalizedValue),
        );
      }}
    >
      <SelectTrigger aria-label="Academic branch" className={triggerClassName}>
        <SelectValue
          placeholder={
            !scopeKey
              ? "Choose syllabus first"
              : allowAll
                ? "All branches"
                : "Select branch"
          }
        />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value="ALL">All branches</SelectItem>}
        {(loadedFor === scopeKey ? options : []).map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
