"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { subscribeTableRefresh } from "@/lib/table-event";
import { buildFeePlanYearOptions, buildFeePlanClassOptions, parseAcademicYearOptions, type AcademicYearOption } from "../../fee-plan-filter-options";

type FeePlan = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  appliesToAllClasses: boolean;

  academicYear?: {
    id: string;
    name: string;
    active?: boolean;
  };

  classes?: {
    id: string;
    class?: {
      id: string;
      name: string;
      branchId?: string;
      branch?: {
        id: string;
        syllabusId: string;
      } | null;
    };
  }[];

  items?: {
    id: string;
    frequency: string;
    amount: string;
    mandatory: boolean;
    feeCategory?: {
      id: string;
      name: string;
    };
  }[];
};

export function useFeePlanTable() {
  const [feePlans, setFeePlans] = useState<FeePlan[]>([]);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");

  const [selectedYear,setAcademicYearId] = useState<string|null>(null);
  const [years,setYears]=useState<AcademicYearOption[]>([]);
  const currentYear=years.find(year=>year.active)?.id??"";
  const academicYearId=selectedYear??currentYear;

  const [syllabusId, setSyllabusId] = useState("");

  const [branchId, setBranchId] = useState("");

  const [classId, setClassId] = useState("");

  const [frequency, setFrequency] = useState("");

  const [status, setStatus] = useState("");

  const fetchFeePlans = useCallback(async () => {
    try {
      setLoading(true);

      const [response,yearResponse]=await Promise.all([fetch("/api/v1/fee-plans",{cache:"no-store"}),fetch("/api/v1/academic-years/options",{cache:"no-store"})]);
      const yearResult=await yearResponse.json();
      if(!yearResponse.ok||!yearResult.success||!Array.isArray(yearResult.data))throw Error("Unable to load academic years.");
      setYears(parseAcademicYearOptions(yearResult.data));

      const result = await response.json();

      if (!response.ok || !result.success || !Array.isArray(result.data)) {
        throw new Error(
          result.message || "Failed to load fee plans.",
        );
      }

      setFeePlans(result.data);
    } catch (error) {
      console.error("Failed to load fee plans:", error);

      setFeePlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void fetchFeePlans();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [fetchFeePlans]);

  useEffect(() => {
    return subscribeTableRefresh("fee-plans", () => {
      void fetchFeePlans();
    });
  }, [fetchFeePlans]);

  const academicYearOptions = useMemo(
    () => buildFeePlanYearOptions(feePlans.map(plan => plan.academicYear), years),
    [feePlans, years],
  );

  const classOptions = useMemo(
    () => buildFeePlanClassOptions(feePlans.flatMap(plan =>
      (plan.classes ?? []).map(item => item.class),
    )),
    [feePlans],
  );

  const filteredFeePlans = useMemo(() => {
    const query = search.trim().toLowerCase();

    return feePlans.filter((plan) => {
      const matchesSearch =
        !query ||
        plan.name.toLowerCase().includes(query) ||
        plan.description?.toLowerCase().includes(query) ||
        plan.classes?.some((item) =>
          item.class?.name.toLowerCase().includes(query),
        ) ||
        plan.items?.some((item) =>
          item.feeCategory?.name.toLowerCase().includes(query),
        );

      const matchesAcademicYear =
        !academicYearId || plan.academicYear?.id === academicYearId;

      const matchesSyllabus =
        !syllabusId ||
        plan.appliesToAllClasses ||
        plan.classes?.some((item) => item.class?.branch?.syllabusId === syllabusId);

      const matchesBranch =
        !branchId ||
        plan.appliesToAllClasses ||
        plan.classes?.some(
          (item) => (item.class?.branch?.id ?? item.class?.branchId) === branchId,
        );

      const matchesClass =
        !classId ||
        plan.appliesToAllClasses ||
        plan.classes?.some((item) => item.class?.id === classId);

      const matchesFrequency =
        !frequency || plan.items?.some((item) => item.frequency === frequency);

      const matchesStatus =
        !status || (status === "ACTIVE" ? plan.active : !plan.active);

      return (
        matchesSearch &&
        matchesAcademicYear &&
        matchesSyllabus &&
        matchesBranch &&
        matchesClass &&
        matchesFrequency &&
        matchesStatus
      );
    });
  }, [academicYearId, branchId, classId, feePlans, frequency, search, status, syllabusId]);

  const clearFilters = () => {
    setAcademicYearId(null);
    setSyllabusId("");
    setBranchId("");
    setClassId("");
    setFrequency("");
    setStatus("");
  };

  return {
    feePlans: filteredFeePlans,
    loading,
    search,
    setSearch,
    academicYearId,
    setAcademicYearId,
    academicYearOptions,
    syllabusId,
    setSyllabusId: (value: string) => {
      setSyllabusId(value);
      setBranchId("");
      setClassId("");
    },
    branchId,
    setBranchId: (value: string) => {
      setBranchId(value);
      setClassId("");
    },
    classId,
    setClassId,
    classOptions,
    frequency,
    setFrequency,
    status,
    setStatus,
    clearFilters,
    hasActiveFilters: Boolean(
      academicYearId || syllabusId || branchId || classId || frequency || status,
    ),
    reload: fetchFeePlans,
  };
}
