"use client";

import { useCallback, useEffect, useState } from "react";

import { useDebounce } from "@/hooks/useDebounce";
import { subscribeTableRefresh } from "@/lib/table-event";

import type { HomeworkListItem } from "../types";

type Response = { data: HomeworkListItem[]; total: number };

export function useHomeworkTable() {
  const [data, setData] = useState<HomeworkListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [version, setVersion] = useState(0);
  const debouncedSearch = useDebounce(search);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (syllabusId) params.set("syllabusId", syllabusId);
    if (branchId) params.set("branchId", branchId);

    void fetch(`/api/v1/homework?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Homework could not be loaded.");
        return response.json();
      })
      .then((result) => {
        if (!active) return;
        if (!result.success) throw new Error(result.message || "Homework could not be loaded.");
        const response = result.data as Response;
        setData(response.data);
        setTotal(response.total);
        const lastPage = Math.max(1, Math.ceil(response.total / pageSize));
        if (page > lastPage) setPage(lastPage);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setData([]);
        setTotal(0);
        setError(reason instanceof Error ? reason.message : "Homework could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [debouncedSearch, syllabusId, branchId, page, pageSize, version]);

  useEffect(() => subscribeTableRefresh("homework", reload), [reload]);

  return {
    data,
    loading,
    error,
    search,
    setSearch: (value: string) => { setLoading(true); setError(null); setSearch(value); setPage(1); },
    syllabusId,
    setSyllabusId: (value: string) => {
      setSyllabusId(value);
      setBranchId("");
      setPage(1);
      setLoading(true);
      setError(null);
    },
    branchId,
    setBranchId: (value: string) => { setLoading(true); setError(null); setBranchId(value); setPage(1); },
    page,
    setPage: (value: number) => { setLoading(true); setError(null); setPage(value); },
    pageSize,
    setPageSize: (value: number) => { setLoading(true); setError(null); setPageSize(value); setPage(1); },
    total,
    reload,
  };
}
