"use client";

import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type WorkspaceFilterSelectProps = { name?: string; label: string; options: { id: string; name: string }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; placeholder?: string; className?: string };

export function WorkspaceFilterSelect({ name, label, options, value, defaultValue, onChange, placeholder = "Select an option", className }: WorkspaceFilterSelectProps) {
  const [local, setLocal] = useState(defaultValue ?? "");
  const current = value ?? local;
  return <>
    <Select value={current || "__empty__"} onValueChange={next => { const val = next === "__empty__" ? "" : next; setLocal(val); onChange?.(val); }}>
      <SelectTrigger aria-label={label} className={className}><SelectValue placeholder={placeholder}/></SelectTrigger>
      <SelectContent>
        {current && !options.some(o => o.id === current) && <SelectItem value={current} disabled>Unavailable selection</SelectItem>}
        {!options.some(o => o.id === "") && <SelectItem value="__empty__" disabled>{placeholder}</SelectItem>}
        {options.map(o => <SelectItem key={o.id || "__empty__"} value={o.id || "__empty__"}>{o.name}</SelectItem>)}
      </SelectContent>
    </Select>
    {name && <input type="hidden" name={name} value={current}/>}
  </>;
}
