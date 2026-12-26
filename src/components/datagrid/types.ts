import type { ColumnDef, OnChangeFn, SortingState } from "@tanstack/react-table";
import type { ReactNode } from "react";

export interface DataGridProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];

  loading?: boolean;
  /** Opt-in display controls; only explicitly hideable named columns are offered. */
  columnControls?: boolean;
  /** Optional column IDs hidden by default until toggled on via the Columns menu. */
  initialHiddenColumns?: string[];
  /** Optional column IDs automatically hidden when every loaded row has an empty value until toggled on manually. */
  autoHideEmptyColumns?: string[];
  /** @deprecated Display view persistence was removed; kept optional for caller compatibility. */
  viewStorageKey?: string;

  page?: number;
  pageSize?: number;
  totalItems?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  sorting?: SortingState;
  /** Supplying this callback delegates ordering to the data source, before pagination. */
  onSortingChange?: OnChangeFn<SortingState>;

  toolbar?: ReactNode;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}
