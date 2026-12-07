import type { ColumnDef } from "@tanstack/react-table";
import type { ReactNode } from "react";

export interface DataGridProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];

  loading?: boolean;
  /** Opt-in display controls; only explicitly hideable named columns are offered. */
  columnControls?: boolean;
  /** Opt-in, caller-scoped local key for display settings only (never records or search terms). */
  viewStorageKey?: string;

  page?: number;
  pageSize?: number;
  totalItems?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;

  toolbar?: ReactNode;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}
