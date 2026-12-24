"use client";

import { useCallback, useEffect, useState } from "react";
import type { OnChangeFn, SortingState } from "@tanstack/react-table";

import { StudentListItem } from "../types";
import { useDebounce } from "@/hooks/useDebounce";
import { StudentStatus } from "@/generated/prisma/enums";
import { subscribeTableRefresh } from "@/lib/table-event";

type StudentResponse = {
  data: StudentListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function useStudentTable() {
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [sorting, setSorting] = useState<SortingState>([]);
  const handleSorting: OnChangeFn<SortingState> = useCallback((updater) => {
    setSorting(typeof updater === "function" ? updater(sorting) : updater);
    setPage(1);
    setLoading(true);
  }, [sorting]);
  const [pageSize] = useState(25);

  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [syllabusId, setSyllabusId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [gender, setGender] = useState<
    "ALL" | "MALE" | "FEMALE" | "OTHER"
  >("ALL");
  const [rteFilter, setRteFilter] = useState<"ALL" | "RTE" | "NON_RTE">("ALL");

  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [reloadVersion, setReloadVersion] = useState(0);
  const debouncedSearch = useDebounce(search, 400);
  const [status, setStatus] = useState<StudentStatus>(StudentStatus.ACTIVE);

  const handleSearch = (value: string) => {
    if (value === search && page === 1) return;
    setLoading(true);
    setSearch(value);
    setPage(1);
  };

  const reload = useCallback(() => {
    setLoading(true);
    setReloadVersion((version) => version + 1);
  }, []);

  const handlePageChange = (nextPage: number) => {
    if (nextPage === page) return;
    setLoading(true);
    setPage(nextPage);
  };

  const handleStatus = (value: StudentStatus) => {
    if (value === status && page === 1) return;
    setLoading(true);
    setStatus(value);
    setPage(1);
  };

  const handleClass = (value: string) => {
    if (value === classId && !sectionId && page === 1) return;
    setLoading(true);
    setClassId(value);
    setSectionId("");
    setPage(1);
  };

  const handleSyllabus = (value: string) => {
    if (value === syllabusId && !branchId && !classId && !sectionId && page === 1) return;
    setLoading(true);
    setSyllabusId(value);
    setBranchId("");
    setClassId("");
    setSectionId("");
    setPage(1);
  };

  const handleBranch = (value: string) => {
    if (value === branchId && !classId && !sectionId && page === 1) return;
    setLoading(true);
    setBranchId(value);
    setClassId("");
    setSectionId("");
    setPage(1);
  };

  const handleGender = (value: "ALL" | "MALE" | "FEMALE" | "OTHER") => {
    if (value === gender && page === 1) return;
    setLoading(true);
    setGender(value);
    setPage(1);
  };

  const handleSection = (value: string) => {
    if (value === sectionId && page === 1) return;
    setLoading(true);
    setSectionId(value);
    setPage(1);
  };

  const handleRteFilter = (value: "ALL" | "RTE" | "NON_RTE") => {
    if (value === rteFilter && page === 1) return;
    setLoading(true);
    setRteFilter(value);
    setPage(1);
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadStudents() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          search: debouncedSearch,
          status,
        });
        if (classId) params.set("classId", classId);
        if (sorting[0]) { params.set("sortBy", sorting[0].id); params.set("sortOrder", sorting[0].desc ? "desc" : "asc"); }
        if (sectionId) params.set("sectionId", sectionId);
        if (syllabusId) params.set("syllabusId", syllabusId);
        if (branchId) params.set("branchId", branchId);
        if (gender !== "ALL") params.set("gender", gender);
        if (rteFilter !== "ALL") params.set("isRte", String(rteFilter === "RTE"));

        const res = await fetch(`/api/v1/students?${params.toString()}`, { signal: controller.signal, cache: "no-store" });
        const result = await res.json();
        const response: StudentResponse = result.data;
        if (!res.ok || result.success === false || !Array.isArray(response?.data)) throw new Error("Unable to load students.");

        if (active) {
          setError(null);
          setStudents(response.data);
          setTotal(response.total);
          setTotalPages(response.totalPages);
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setStudents([]);
          setTotal(0);
          setTotalPages(0);
          setError("Unable to load students. Please retry.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadStudents();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    page,
    pageSize,
    debouncedSearch,
    status,
    classId,
    sectionId,
    syllabusId,
    branchId,
    gender,
    rteFilter,
    reloadVersion,
    sorting,
  ]);

  useEffect(() => {
    return subscribeTableRefresh("students", reload);
  }, [reload]);

  return {
    students,
    sorting,
    setSorting: handleSorting,
    loading,
    error,

    page,
    setPage: handlePageChange,

    pageSize,

    search,
    setSearch: handleSearch,

    total,
    totalPages,

    reload,

    status,
    setStatus: handleStatus,

    classId,
    setClassId: handleClass,
    sectionId,
    setSectionId: handleSection,
    syllabusId,
    setSyllabusId: handleSyllabus,
    branchId,
    setBranchId: handleBranch,
    gender,
    setGender: handleGender,
    rteFilter,
    setRteFilter: handleRteFilter,
  };
}
