import { compareAcademicClasses } from "./roster-order.ts";

export type ColumnSort = { column: string; direction: "asc" | "desc" } | null;
export type SortValue = string | number | boolean | Date | null | undefined;
export type SortColumns<T> = Record<string, (row: T) => SortValue>;
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
export function nextColumnSort(current: ColumnSort, column: string): ColumnSort {
  return current?.column !== column ? { column, direction: "asc" } : current.direction === "asc" ? { column, direction: "desc" } : null;
}
export function sortColumnRows<T>(rows: readonly T[], sort: ColumnSort, columns: SortColumns<T>): T[] {
  const accessor = sort ? columns[sort.column] : undefined;
  if (!sort || !accessor) return [...rows];
  return [...rows].sort((a, b) => {
    let first = accessor(a), second = accessor(b);
    const missingFirst = first == null || first === "", missingSecond = second == null || second === "";
    if (missingFirst !== missingSecond) return missingFirst ? 1 : -1;
    if (missingFirst) return 0;
    if (first instanceof Date) first = first.getTime();
    if (second instanceof Date) second = second.getTime();
    const delta = typeof first === "number" && typeof second === "number" ? first - second :
      sort.column === "class" ? compareAcademicClasses(String(first), String(second)) : natural.compare(String(first), String(second));
    return sort.direction === "asc" ? delta : -delta;
  });
}
