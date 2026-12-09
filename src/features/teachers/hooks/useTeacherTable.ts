"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { TeacherListItem } from "../types";
import { subscribeTableRefresh } from "@/lib/table-event";

type Response = {
  data: TeacherListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function useTeacherTable() {
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [total, setTotal] = useState(0);

  const reload = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (search.trim()) params.set("search", search.trim());
    try {
      const res = await fetch(`/api/v1/teachers?${params}`, { cache: "no-store", signal: controller.signal });
      const result = await res.json();
      if (controller.signal.aborted) return;
      const data: Response = result.data;
      if (!res.ok || !result.success || !Array.isArray(data?.data)) throw new Error("Unable to load teachers.");
      setTeachers(data.data);
      setTotal(data.total);
    } catch {
      if (!controller.signal.aborted) {
        setTeachers([]);
        setTotal(0);
        setError("Unable to load teachers. Please retry.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    const unsubscribe = subscribeTableRefresh("teachers", reload);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
      unsubscribe();
    };
  }, [reload]);

  function changeSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return { teachers, loading, error, search, setSearch: changeSearch, page, setPage, total, pageSize, reload };
}
