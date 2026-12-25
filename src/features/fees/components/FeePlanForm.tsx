"use client";

import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  feePlanSchema,
  FeePlanInput,
  FeePlanFormValues,
} from "../schemas/fee-plan.schema";

import { Input } from "@/components/ui/input";
import { selectTriggerClasses } from "@/components/ui/select-styles";
import { LockKeyhole } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { RemoteCombobox } from "@/components/common/combobox/RemoteCombobox";
import { SyllabusSelect } from "@/components/common/select/SyllabusSelect";
import { AcademicBranchSelect } from "@/components/common/select/AcademicBranchSelect";
import { customScheduleError } from "../custom-schedule-validation";

import { toast } from "sonner";
import { refreshTable } from "@/lib/table-event";

type AcademicYear = {
  id: string;
  name: string;
  active: boolean;
};

type SchoolClass = {
  id: string;
  name: string;
};

type FeeCategory = {
  id: string;
  name: string;
  active: boolean;
};

type Props = {
  mode: "create" | "edit";
  feePlanId?: string;
  onSuccess: () => void;
  onPendingChange?: (pending: boolean, saving: boolean) => void;
};

type CustomInstallment = {
  name: string;
  amount: number;
  dueDate: string;
  sequence: number;
  periodStart: string;
  periodEnd: string;
};

const frequencies = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "TERMLY", label: "Termly" },
  { value: "HALF_YEARLY", label: "Half-yearly" },
  { value: "ANNUAL", label: "Annual" },
  { value: "CUSTOM", label: "Custom" },
] as const;

const defaultValues: FeePlanFormValues = {
  academicYearId: "",
  name: "",
  description: "",
  appliesToAllClasses: false,
  classIds: [],
  items: [
    {
      feeCategoryId: "",
      frequency: "MONTHLY",
      amount: 0,
      mandatory: true,
    },
  ],
};

export function FeePlanForm({ mode, feePlanId, onSuccess, onPendingChange }: Props) {
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classSyllabusId, setClassSyllabusId] = useState<string>("");
  const [classBranchId, setClassBranchId] = useState<string>("");
  const [filteredClassIds, setFilteredClassIds] = useState<Set<string> | null>(null);

  const [feeCategories, setFeeCategories] = useState<FeeCategory[]>([]);

  const [hasGeneratedInstallments, setHasGeneratedInstallments] =
    useState(false);

  const [customInstallments, setCustomInstallments] = useState<
    Record<number, CustomInstallment[]>
  >({});

  const form = useForm<FeePlanFormValues, unknown, FeePlanInput>({
    resolver: zodResolver(feePlanSchema),
    defaultValues,
  });

  const dirty = form.formState.isDirty || Object.values(customInstallments).some(rows => rows.length > 0);
  useEffect(() => {
    onPendingChange?.(dirty, loading);
    if (!dirty && !loading) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, loading, onPendingChange]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  /*
   * React Compiler-safe form subscriptions.
   * Do not use form.watch().
   */
  const appliesToAllClasses = useWatch({
    control: form.control,
    name: "appliesToAllClasses",
  });

  const selectedClassIds = useWatch({
    control: form.control,
    name: "classIds",
  }) ?? [];

  const selectedYear = useWatch({ control: form.control, name: "academicYearId" });
  const watchedItems = useWatch({
    control: form.control,
    name: "items",
  });

  /*
   * Load dropdown data.
   */
  useEffect(() => {
    async function loadData() {
      try {
        const [academicYearResponse, classResponse, categoryResponse] =
          await Promise.all([
            fetch("/api/v1/academic-years"),
            fetch("/api/v1/classes"),
            fetch("/api/v1/fee-categories"),
          ]);

        const [academicYearResult, classResult, categoryResult] =
          await Promise.all([
            academicYearResponse.json(),
            classResponse.json(),
            categoryResponse.json(),
          ]);

        if (academicYearResult.success) {
          const years = (academicYearResult.data?.data ?? []) as AcademicYear[];
          setAcademicYears(years);

          if (mode === "create" && !form.getValues("academicYearId")) {
            const activeYear = years.find((year) => year.active);

            if (activeYear) {
              form.resetField("academicYearId", { defaultValue: activeYear.id });
            }
          }
        }

        if (classResult.success) {
          setClasses(classResult.data?.data ?? []);
        }

        if (categoryResult.success) {
          setFeeCategories(
            (categoryResult.data ?? []).filter(
              (category: FeeCategory) => category.active,
            ),
          );
        }
      } catch {
        toast.error("Failed to load fee plan data.");
      }
    }

    void loadData();
  }, [form, mode]);

  useEffect(() => {
    if (!classSyllabusId && !classBranchId) {
      return;
    }
    let active = true;
    const qs = new URLSearchParams();
    if (classSyllabusId) qs.set("syllabusId", classSyllabusId);
    if (classBranchId) qs.set("branchId", classBranchId);
    void fetch(`/api/v1/classes/options?${qs.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        const ids = new Set<string>(
          Array.isArray(json.data) ? json.data.map((c: { id: string }) => c.id) : [],
        );
        setFilteredClassIds(ids);
      })
      .catch(() => {
        if (active) setFilteredClassIds(null);
      });
    return () => {
      active = false;
    };
  }, [classSyllabusId, classBranchId]);

  const visibleClasses = (classSyllabusId || classBranchId) && filteredClassIds
    ? classes.filter((c) => filteredClassIds.has(c.id))
    : classes;

  function toggleClassId(id: string) {
    const next = selectedClassIds.includes(id)
      ? selectedClassIds.filter((item) => item !== id)
      : [...selectedClassIds, id];
    form.setValue("classIds", next, { shouldDirty: true, shouldValidate: true });
  }

  /*
   * Load existing fee plan in edit mode.
   */
  useEffect(() => {
    if (mode !== "edit" || !feePlanId) {
      return;
    }

    async function loadPlan() {
      try {
        const response = await fetch(`/api/v1/fee-plans/${feePlanId}`);

        const result = await response.json();

        if (!result.success) {
          toast.error(result.message);
          return;
        }

        const plan = result.data;

        const hasInstallments =
          plan.items?.some(
            (item: {
              _count?: {
                installments: number;
                customInstallments?: number;
                studentFees?: number;
                studentFeeItems?: number;
              };
            }) => Object.values(item._count ?? {}).some(count => count > 0),
          ) ?? false;

        setHasGeneratedInstallments(hasInstallments);

        form.reset({
          academicYearId: plan.academicYearId,
          name: plan.name,
          description: plan.description ?? "",
          appliesToAllClasses: plan.appliesToAllClasses,
          classIds:
            plan.classes?.map((item: { classId: string }) => item.classId) ??
            [],
          items:
            plan.items?.map(
              (item: {
                feeCategoryId: string;
                frequency: FeePlanInput["items"][number]["frequency"];
                amount: string | number;
                mandatory: boolean;
              }) => ({
                feeCategoryId: item.feeCategoryId,
                frequency: item.frequency,
                amount: Number(item.amount),
                mandatory: item.mandatory,
              }),
            ) ?? [],
        });
      } catch {
        toast.error("Failed to load fee plan.");
      }
    }

    void loadPlan();
  }, [mode, feePlanId, form]);

  function getCustomInstallments(index: number): CustomInstallment[] {
    return customInstallments[index] ?? [];
  }

  /*
   * Add custom installment.
   */
  function addCustomInstallment(itemIndex: number) {
    setCustomInstallments((current) => {
      const existing = current[itemIndex] ?? [];

      const sequence = existing.length + 1;

      return {
        ...current,
        [itemIndex]: [
          ...existing,
          {
            name: "",
            amount: 0,
            dueDate: "",
            sequence,
            periodStart: "",
            periodEnd: "",
          },
        ],
      };
    });
  }

  /*
   * Remove custom installment.
   *
   * Calculate the new total first and then
   * update the React Hook Form value.
   */
  function removeCustomInstallment(
    itemIndex: number,
    installmentIndex: number,
  ) {
    const existing = customInstallments[itemIndex] ?? [];

    const updated = existing
      .filter((_, index) => index !== installmentIndex)
      .map((item, index) => ({
        ...item,
        sequence: index + 1,
      }));

    const total = updated.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );

    form.setValue(`items.${itemIndex}.amount`, total, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setCustomInstallments((current) => ({
      ...current,
      [itemIndex]: updated,
    }));
  }

  /*
   * Update custom installment.
   *
   * Do not call form.setValue() inside the
   * setCustomInstallments updater.
   */
  function updateCustomInstallment(
    itemIndex: number,
    installmentIndex: number,
    field: keyof CustomInstallment,
    value: string | number,
  ) {
    const existing = customInstallments[itemIndex] ?? [];

    const updated = existing.map((item, index) =>
      index === installmentIndex
        ? {
            ...item,
            [field]: value,
          }
        : item,
    );

    const total = updated.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );

    form.setValue(`items.${itemIndex}.amount`, total, {
      shouldDirty: true,
      shouldValidate: true,
    });

    setCustomInstallments((current) => ({
      ...current,
      [itemIndex]: updated,
    }));
  }

  /*
   * Remove fee item and its related
   * custom installment data.
   */
  function removeFeeItem(itemIndex: number) {
    remove(itemIndex);

    setCustomInstallments((current) => {
      const updated: Record<number, CustomInstallment[]> = {};

      Object.entries(current).forEach(([key, installments]) => {
        const index = Number(key);

        if (index < itemIndex) {
          updated[index] = installments;
        }

        if (index > itemIndex) {
          updated[index - 1] = installments;
        }
      });

      return updated;
    });
  }

  /*
   * Validate custom installments before
   * creating the fee plan.
   */
  function validateCustomInstallments(values: FeePlanInput): boolean {
    for (let index = 0; index < values.items.length; index++) {
      const item = values.items[index];

      if (item.frequency !== "CUSTOM") {
        continue;
      }

      const installments = getCustomInstallments(index);
      const scheduleError = customScheduleError(installments, item.amount);
      if (scheduleError) { toast.error(scheduleError); return false; }

      if (installments.length === 0) {
        toast.error("Add at least one custom installment.");

        return false;
      }

      const invalidInstallment = installments.find(
        (installment) =>
          !installment.name.trim() ||
          installment.amount <= 0 ||
          !installment.dueDate ||
          !installment.periodStart ||
          !installment.periodEnd,
      );

      if (invalidInstallment) {
        toast.error("Complete all custom installment fields.");

        return false;
      }
    }

    return true;
  }

  async function onSubmit(values: FeePlanInput) {
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (!hasGeneratedInstallments && !validateCustomInstallments(values)) {
        return;
      }

      setLoading(true);

      const url =
        mode === "create"
          ? "/api/v1/fee-plans"
          : `/api/v1/fee-plans/${feePlanId}`;

      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(url, {
        method,

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(!hasGeneratedInstallments ? { ...values, items: values.items.map((item, index) => ({ ...item, ...(item.frequency === "CUSTOM" ? { customInstallments: getCustomInstallments(index) } : {}) })) } : values),
      });

      const result = await response.json();

      if (!result.success) {
        toast.error(result.message || "Failed to save fee plan.");

        return;
      }

      toast.success(
        mode === "create" ? "Fee plan created." : "Fee plan updated.",
      );

      refreshTable("fee-plans");
      onSuccess();
    } catch {
      toast.error("Failed to save fee plan.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(event) => { void form.handleSubmit(onSubmit)(event); }} className="min-w-0 space-y-4" aria-busy={loading}>
      {/* Academic Year */}

      <div className="space-y-2">
        <label htmlFor="fee-plan-year" className="text-sm font-medium">Academic Year</label>

        <input type="hidden" {...form.register("academicYearId")} />
        <RemoteCombobox id="fee-plan-year" ariaInvalid={!!form.formState.errors.academicYearId}
          value={selectedYear} options={academicYears.map(year => ({ id: year.id, label: year.name }))}
          disabled={mode === "edit" || loading} placeholder="Select academic year"
          ariaLabel="Academic year" onChange={value => form.setValue("academicYearId", value, { shouldDirty: true, shouldValidate: true })} />
      </div>

      {/* Name */}

      <div className="space-y-2">
        <label htmlFor="fee-plan-name" className="text-sm font-medium">Fee Plan Name</label>

        <Input id="fee-plan-name" aria-invalid={!!form.formState.errors.name} placeholder="LKG Fee Plan 2026-27" {...form.register("name")} />
      </div>

      {/* Description */}

      <div className="space-y-2">
        <label htmlFor="fee-plan-description" className="text-sm font-medium">Description</label>

        <Textarea
          id="fee-plan-description"
          placeholder="Describe this fee plan..."
          {...form.register("description")}
        />
      </div>

      {/* Classes */}

      <div className="space-y-3">
        <label className="text-sm font-medium">Classes</label>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("appliesToAllClasses")} />
          Apply to all classes
        </label>

        {!appliesToAllClasses && (
          <div className="space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-2">
              <SyllabusSelect
                value={classSyllabusId}
                allowAll
                disabled={loading}
                onChange={(val) => {
                  setClassSyllabusId(val ?? "");
                  setClassBranchId("");
                }}
              />
              <AcademicBranchSelect
                syllabusId={classSyllabusId || undefined}
                value={classBranchId}
                allowAll
                disabled={loading}
                onChange={(val) => setClassBranchId(val ?? "")}
              />
            </div>
            <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2">
              {visibleClasses.length === 0 ? (
                <p className="col-span-2 py-2 text-center text-xs text-muted-foreground">
                  No classes match the selected syllabus/branch.
                </p>
              ) : (
                visibleClasses.map((schoolClass) => (
                  <label
                    key={schoolClass.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedClassIds.includes(schoolClass.id)}
                      onChange={() => toggleClassId(schoolClass.id)}
                    />

                    {schoolClass.name}
                  </label>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Locked Notice */}

      {mode === "edit" && hasGeneratedInstallments && (
        <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm">
          <p className="flex items-center gap-2 font-semibold"><LockKeyhole aria-hidden="true" className="size-4 text-muted-foreground" />Fee structure locked</p>

          <p className="mt-1 text-muted-foreground">
            Schedules or assigned fees already exist for this fee plan. Fee
            category, frequency, amount, and mandatory status cannot be changed.
          </p>
        </div>
      )}

      {/* Fee Items */}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Fee Items</h3>

          <Button
            type="button"
            variant="outline"
            disabled={hasGeneratedInstallments}
            onClick={() =>
              append({
                feeCategoryId: "",
                frequency: "MONTHLY",
                amount: 0,
                mandatory: true,
              })
            }
          >
            Add Fee Item
          </Button>
        </div>

        {fields.map((field, index) => {
          const frequency = watchedItems?.[index]?.frequency;

          const installments = getCustomInstallments(index);

          return (
            <div key={field.id} className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
              {/* Category */}

              <div className="space-y-2">
                <label className="text-sm font-medium">Fee Category</label>

                <input type="hidden" {...form.register(`items.${index}.feeCategoryId`)} />
                <RemoteCombobox
                  value={watchedItems?.[index]?.feeCategoryId}
                  options={feeCategories.map(category => ({ id: category.id, label: category.name }))}
                  disabled={hasGeneratedInstallments || loading}
                  placeholder="Select category" ariaLabel={`Fee category ${index + 1}`}
                  ariaInvalid={!!form.formState.errors.items?.[index]?.feeCategoryId}
                  onChange={value => form.setValue(`items.${index}.feeCategoryId`, value, { shouldDirty: true, shouldValidate: true })}
                />
              </div>

              {/* Frequency */}

              <div className="space-y-2">
                <label htmlFor={`fee-frequency-${field.id}`} className="text-sm font-medium">Frequency</label>

                <select
                  id={`fee-frequency-${field.id}`}
                  disabled={hasGeneratedInstallments || loading}
                  className={selectTriggerClasses}
                  {...form.register(`items.${index}.frequency`)}
                >
                  {frequencies.map((frequencyOption) => (
                    <option
                      key={frequencyOption.value}
                      value={frequencyOption.value}
                    >
                      {frequencyOption.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Standard Amount */}

              {frequency !== "CUSTOM" && (
                <div className="space-y-2">
                  <label htmlFor={`fee-amount-${field.id}`} className="text-sm font-medium">Amount</label>

                  <Input
                    id={`fee-amount-${field.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    disabled={hasGeneratedInstallments}
                    {...form.register(`items.${index}.amount`, {
                      valueAsNumber: true,
                    })}
                  />
                </div>
              )}

              {/* Termly */}

              {frequency === "TERMLY" && (
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="text-sm font-medium">Termly Installments</p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Four installments will be generated automatically for the
                    academic year.
                  </p>

                  <div className="mt-3 space-y-1 text-sm">
                    <p>Term 1</p>
                    <p>Term 2</p>
                    <p>Term 3</p>
                    <p>Term 4</p>
                  </div>
                </div>
              )}

              {/* Custom Installments */}

              {frequency === "CUSTOM" && hasGeneratedInstallments && <p className="text-sm text-muted-foreground">Existing custom schedule is preserved. Open installments to review it.</p>}
              {frequency === "CUSTOM" && !hasGeneratedInstallments && (
                <div className="min-w-0 space-y-3 rounded-xl border border-border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">Custom Installments</p>

                      <p className="text-xs text-muted-foreground">
                        Define your own payment schedule.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={hasGeneratedInstallments}
                      onClick={() => addCustomInstallment(index)}
                    >
                      Add Installment
                    </Button>
                  </div>

                  {installments.map((installment, installmentIndex) => (
                    <div
                      key={`${field.id}-${installmentIndex}`}
                      className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">
                          Installment {installment.sequence}
                        </p>

                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={hasGeneratedInstallments}
                          onClick={() =>
                            removeCustomInstallment(index, installmentIndex)
                          }
                        >
                          Remove
                        </Button>
                      </div>

                      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="min-w-0 space-y-1">
                          <label className="text-xs font-medium">Name</label>

                          <Input
                            aria-label={`Installment ${installmentIndex + 1} name`}
                            placeholder="April Fee"
                            disabled={hasGeneratedInstallments}
                            value={installment.name}
                            onChange={(event) =>
                              updateCustomInstallment(
                                index,
                                installmentIndex,
                                "name",
                                event.target.value,
                              )
                            }
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <label className="text-xs font-medium">Amount</label>

                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            aria-label={`Installment ${installmentIndex + 1} amount`}
                            placeholder="10000"
                            disabled={hasGeneratedInstallments}
                            value={installment.amount || ""}
                            onChange={(event) =>
                              updateCustomInstallment(
                                index,
                                installmentIndex,
                                "amount",
                                Number(event.target.value),
                              )
                            }
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <label className="text-xs font-medium">
                            Due Date
                          </label>

                          <Input
                            type="date"
                            disabled={hasGeneratedInstallments}
                            aria-label={`Installment ${installmentIndex + 1} due date`}
                            value={installment.dueDate}
                            onChange={(event) =>
                              updateCustomInstallment(
                                index,
                                installmentIndex,
                                "dueDate",
                                event.target.value,
                              )
                            }
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <label className="text-xs font-medium">
                            Period Start
                          </label>

                          <Input
                            type="date"
                            disabled={hasGeneratedInstallments}
                            aria-label={`Installment ${installmentIndex + 1} period start`}
                            value={installment.periodStart}
                            onChange={(event) =>
                              updateCustomInstallment(
                                index,
                                installmentIndex,
                                "periodStart",
                                event.target.value,
                              )
                            }
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <label className="text-xs font-medium">
                            Period End
                          </label>

                          <Input
                            type="date"
                            disabled={hasGeneratedInstallments}
                            aria-label={`Installment ${installmentIndex + 1} period end`}
                            value={installment.periodEnd}
                            onChange={(event) =>
                              updateCustomInstallment(
                                index,
                                installmentIndex,
                                "periodEnd",
                                event.target.value,
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  {installments.length === 0 && (
                    <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                      No custom installments added.
                    </div>
                  )}
                </div>
              )}

              {/* Mandatory */}

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={hasGeneratedInstallments}
                  {...form.register(`items.${index}.mandatory`)}
                />
                Mandatory
              </label>

              {/* Remove Fee Item */}

              {fields.length > 1 && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={hasGeneratedInstallments}
                  onClick={() => removeFeeItem(index)}
                >
                  Remove
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {/* Validation Error */}

      {Object.keys(form.formState.errors).length > 0 && (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          Please complete all required fields.
        </div>
      )}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading
          ? "Saving..."
          : mode === "create"
            ? "Create Fee Plan"
            : "Update Fee Plan"}
      </Button>
    </form>
  );
}
