"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
} from "lucide-react";

import { SavedPermissionPreview } from "./SavedPermissionPreview";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAFF_PERMISSION_MODULES } from "@/lib/staff-permissions";
import { DATA_SCOPE_LEVELS, type DataScopeLevel } from "@/lib/authorization/scopes";
import type { StaffUserRow } from "./StaffUsersDirectory";

type DesignationRecord = {
  id: string;
  name: string;
  description: string | null;
  baseRole: string;
  isSystemDefault: boolean;
  isActive: boolean;
  permissionTemplateId: string | null;
  permissionTemplate?: { id: string; name: string; baseRole: string; isActive: boolean } | null;
  _count?: { memberships: number };
};

type TemplateRecord = {
  id: string;
  name: string;
  description: string | null;
  baseRole: string;
  isSystemDefault: boolean;
  isActive: boolean;
  modulePermissions: string[];
  actionPermissions: string[];
  defaultScope: { level: DataScopeLevel; classIds?: string[]; sectionIds?: string[] } | null;
  _count?: { memberships: number; designations: number };
};

const STAFF_BASE_ROLES = [
  { value: "SCHOOL_ADMIN", label: "School Admin" },
  { value: "TEACHER", label: "Teacher" },
  { value: "ACCOUNTANT", label: "Accountant" },
  { value: "RECEPTIONIST", label: "Receptionist" },
] as const;

export function DesignationsAndTemplatesManager({
  staffRows,
}: {
  staffRows: StaffUserRow[];
}) {
  const [activeTab, setActiveTab] = useState<"designations" | "templates" | "assign">("designations");
  const [designations, setDesignations] = useState<DesignationRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // Create designation state
  const [newDesigName, setNewDesigName] = useState("");
  const [newDesigRole, setNewDesigRole] = useState<string>("TEACHER");
  const [newDesigDesc, setNewDesigDesc] = useState("");
  const [newDesigTemplateId, setNewDesigTemplateId] = useState("");

  // Create template state
  const [newTplName, setNewTplName] = useState("");
  const [newTplRole, setNewTplRole] = useState<string>("TEACHER");
  const [newTplDesc, setNewTplDesc] = useState("");
  const [newTplScope, setNewTplScope] = useState<DataScopeLevel>("ASSIGNED");
  const [newTplModules, setNewTplModules] = useState<Record<string, "NONE" | "VIEW" | "MANAGE">>({});

  // Staff assignment & preview state
  const operationalStaff = useMemo(
    () => staffRows.filter((r) => !["SUPER_ADMIN", "PARENT", "STUDENT"].includes(r.role)),
    [staffRows],
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>(operationalStaff[0]?.id ?? "");
  const [assignDesigId, setAssignDesigId] = useState<string>("");
  const [assignTemplateId, setAssignTemplateId] = useState<string>("");
  const [assignScope, setAssignScope] = useState<DataScopeLevel>("ASSIGNED");
  const [assignOverride, setAssignOverride] = useState<boolean>(false);

  const fetchRbacData = useCallback(async () => {
    const [dRes, tRes] = await Promise.all([
      fetch("/api/v1/staff-accounts/designations"),
      fetch("/api/v1/staff-accounts/templates"),
    ]);
    if (!dRes.ok || !tRes.ok) {
      throw new Error("Unable to load designations and permission templates.");
    }
    const dJson = (await dRes.json()) as { data?: { designations?: DesignationRecord[] } };
    const tJson = (await tRes.json()) as { data?: { templates?: TemplateRecord[] } };
    return {
      designations: dJson.data?.designations ?? [],
      templates: tJson.data?.templates ?? [],
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const data = await fetchRbacData();
      setDesignations(data.designations);
      setTemplates(data.templates);
    } catch (err) {
      setFeedback({
        tone: "err",
        text: err instanceof Error ? err.message : "Failed to load RBAC settings.",
      });
    } finally {
      setLoading(false);
    }
  }, [fetchRbacData]);

  useEffect(() => {
    let active = true;
    void fetchRbacData()
      .then((data) => {
        if (!active) return;
        setDesignations(data.designations);
        setTemplates(data.templates);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setFeedback({
          tone: "err",
          text: err instanceof Error ? err.message : "Failed to load RBAC settings.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchRbacData]);

  const selectedStaff = useMemo(
    () => operationalStaff.find((s) => s.id === selectedStaffId) ?? null,
    [operationalStaff, selectedStaffId],
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === assignTemplateId) ?? null,
    [templates, assignTemplateId],
  );

  async function handleCreateDesignation(e: React.FormEvent) {
    e.preventDefault();
    if (!newDesigName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/staff-accounts/designations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newDesigName.trim(),
          description: newDesigDesc.trim() || null,
          baseRole: newDesigRole,
          permissionTemplateId: newDesigTemplateId || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to create designation.");
      setNewDesigName("");
      setNewDesigDesc("");
      setNewDesigTemplateId("");
      setFeedback({ tone: "ok", text: "School designation created." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Error creating designation." });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDesignationActive(item: DesignationRecord) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/staff-accounts/designations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update designation.");
      setFeedback({
        tone: "ok",
        text: item.isActive ? `Archived "${item.name}".` : `Restored "${item.name}".`,
      });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTplName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const modulePermissions = Object.entries(newTplModules)
        .filter(([, level]) => level === "VIEW" || level === "MANAGE")
        .map(([mod, level]) => `${mod}:${level}`);

      const res = await fetch("/api/v1/staff-accounts/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTplName.trim(),
          description: newTplDesc.trim() || null,
          baseRole: newTplRole,
          modulePermissions,
          defaultScope: { level: newTplScope },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to create permission template.");
      setNewTplName("");
      setNewTplDesc("");
      setNewTplModules({});
      setFeedback({ tone: "ok", text: "Permission template created." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Error creating template." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicateTemplate(id: string) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/staff-accounts/templates/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to duplicate template.");
      setFeedback({ tone: "ok", text: "Permission template duplicated." });
      await loadData();
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Duplicate failed." });
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignAuthorization(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStaffId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/staff-accounts/${selectedStaffId}/authorization`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designationId: assignDesigId || null,
          permissionTemplateId: assignTemplateId || null,
          customPermissionsEnabled: assignOverride,
          dataScope: { level: assignScope },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update staff authorization.");
      setFeedback({
        tone: "ok",
        text: "Staff designation, permission template, and data scope updated.",
      });
    } catch (err) {
      setFeedback({ tone: "err", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="premium-card overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-border/70 bg-gradient-to-r from-card via-card to-primary/4 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-7">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <SlidersHorizontal className="size-4.5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
              Access Governance
            </p>
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Designations, Permission Templates & Data Scopes
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Configure school-specific titles, reusable permission templates, and data boundaries.
              Privacy Authority and Contact Vault ownership are managed separately under Privacy Controls.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-border/70 bg-slate-50/90 p-1 dark:bg-muted/50">
          {(
            [
              { id: "designations", label: "Designations", icon: Tag },
              { id: "templates", label: "Templates", icon: Layers },
              { id: "assign", label: "Assign & Preview", icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-white text-foreground shadow-xs ring-1 ring-border/70 dark:bg-card"
                    : "text-slate-600 hover:text-foreground dark:text-slate-300"
                }`}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center rounded-lg p-1.5 text-slate-600 hover:bg-white hover:text-foreground dark:text-slate-300 dark:hover:bg-card"
            title="Refresh"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`mx-5 mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium md:mx-7 ${
            feedback.tone === "ok"
              ? "border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="p-5 md:p-7">
        {activeTab === "designations" ? (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                School Designations ({designations.length})
              </p>
              <div className="divide-y divide-border/60 rounded-xl border border-border/70">
                {designations.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {item.name}
                        </span>
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {item.baseRole.replaceAll("_", " ")}
                        </span>
                        {item.permissionTemplate ? (
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Template: {item.permissionTemplate.name}
                          </span>
                        ) : null}
                        {!item.isActive ? (
                          <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Archived
                          </span>
                        ) : null}
                      </div>
                      {item.description ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">
                        {item._count?.memberships ?? 0} staff
                      </span>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleToggleDesignationActive(item)}
                        className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        {item.isActive ? "Archive" : "Restore"}
                      </button>
                    </div>
                  </div>
                ))}
                {!loading && designations.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    No designations found.
                  </p>
                ) : null}
              </div>
            </div>

            <form
              onSubmit={handleCreateDesignation}
              className="space-y-3.5 rounded-2xl border border-border/70 bg-white p-5 dark:bg-card"
            >
              <p className="text-sm font-bold text-foreground">Add Custom Designation</p>
              <p className="text-xs text-muted-foreground">
                Renaming or creating a designation never grants Privacy Authority or Contact Vault access.
              </p>
              <div>
                <label className="text-xs font-medium text-foreground">Name</label>
                <input
                  value={newDesigName}
                  onChange={(e) => setNewDesigName(e.target.value)}
                  placeholder="e.g., Sports Coordinator"
                  maxLength={80}
                  required
                  className="mt-1 w-full rounded-xl border border-border/80 bg-white px-3 py-2 text-xs text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:bg-card"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Base Role</label>
                <Select value={newDesigRole} onValueChange={setNewDesigRole}>
                  <SelectTrigger className="mt-1 h-9 w-full rounded-xl border-border/80 bg-white px-3 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAFF_BASE_ROLES.map((r) => (
                      <SelectItem key={r.value} value={r.value} className="text-xs">
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">
                  Linked Permission Template (Optional)
                </label>
                <Select
                  value={newDesigTemplateId || "__NONE__"}
                  onValueChange={(v) => setNewDesigTemplateId(v === "__NONE__" ? "" : v)}
                >
                  <SelectTrigger className="mt-1 h-9 w-full rounded-xl border-border/80 bg-white px-3 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__NONE__" className="text-xs">
                      None (use base role defaults)
                    </SelectItem>
                    {templates
                      .filter((t) => t.isActive)
                      .map((t) => (
                        <SelectItem key={t.id} value={t.id} className="text-xs">
                          {t.name} ({t.baseRole})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Description</label>
                <input
                  value={newDesigDesc}
                  onChange={(e) => setNewDesigDesc(e.target.value)}
                  placeholder="Optional responsibilities summary"
                  maxLength={300}
                  className="mt-1 w-full rounded-xl border border-border/80 bg-white px-3 py-2 text-xs text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:bg-card"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Create Designation
              </button>
            </form>
          </div>
        ) : null}

        {activeTab === "templates" ? (
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Permission Templates ({templates.length})
              </p>
              <div className="divide-y divide-border/60 rounded-xl border border-border/70">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="space-y-1.5 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{tpl.name}</span>
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {tpl.baseRole.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Scope: {tpl.defaultScope?.level ?? "ROLE DEFAULT"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {tpl._count?.memberships ?? 0} staff
                        </span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDuplicateTemplate(tpl.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                        >
                          <Copy className="size-3" />
                          Duplicate
                        </button>
                      </div>
                    </div>
                    {tpl.description ? (
                      <p className="text-xs text-muted-foreground">{tpl.description}</p>
                    ) : null}
                    <p className="text-[11px] text-muted-foreground">
                      {tpl.modulePermissions.length} module rules · {tpl.actionPermissions.length} granular actions
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleCreateTemplate}
              className="space-y-3.5 rounded-2xl border border-border/70 bg-white p-5 dark:bg-card"
            >
              <p className="text-sm font-bold text-foreground">Create Permission Template</p>
              <div>
                <label className="text-xs font-medium text-foreground">Template Name</label>
                <input
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="e.g., Junior Class Teacher"
                  maxLength={80}
                  required
                  className="mt-1 w-full rounded-xl border border-border/80 bg-white px-3 py-2 text-xs text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:bg-card"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-medium text-foreground">Base Role</label>
                  <Select value={newTplRole} onValueChange={setNewTplRole}>
                    <SelectTrigger className="mt-1 h-9 w-full rounded-xl border-border/80 bg-white px-2.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAFF_BASE_ROLES.map((r) => (
                        <SelectItem key={r.value} value={r.value} className="text-xs">
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">Default Data Scope</label>
                  <Select
                    value={newTplScope}
                    onValueChange={(v) => setNewTplScope(v as DataScopeLevel)}
                  >
                    <SelectTrigger className="mt-1 h-9 w-full rounded-xl border-border/80 bg-white px-2.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DATA_SCOPE_LEVELS.map((level) => (
                        <SelectItem key={level} value={level} className="text-xs">
                          {level}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Description</label>
                <input
                  value={newTplDesc}
                  onChange={(e) => setNewTplDesc(e.target.value)}
                  placeholder="Optional description"
                  maxLength={300}
                  className="mt-1 w-full rounded-xl border border-border/80 bg-white px-3 py-2 text-xs text-foreground shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 dark:bg-card"
                />
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border/70 bg-white p-3 dark:bg-card">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Module Access Levels
                </p>
                {STAFF_PERMISSION_MODULES.map((mod) => (
                  <div key={mod.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate">{mod.label}</span>
                    <Select
                      value={newTplModules[mod.key] ?? "NONE"}
                      onValueChange={(v) =>
                        setNewTplModules((prev) => ({
                          ...prev,
                          [mod.key]: v as "NONE" | "VIEW" | "MANAGE",
                        }))
                      }
                    >
                      <SelectTrigger className="h-7 w-24 rounded-lg border-border/80 bg-white px-2 text-[11px] font-normal text-foreground dark:bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE" className="text-xs">None</SelectItem>
                        <SelectItem value="VIEW" className="text-xs">View</SelectItem>
                        <SelectItem value="MANAGE" className="text-xs">Manage</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="size-3.5" />
                Save Template
              </button>
            </form>
          </div>
        ) : null}

        {activeTab === "assign" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleAssignAuthorization}
              className="space-y-4 rounded-2xl border border-border/70 bg-white p-5 dark:bg-card"
            >
              <p className="text-sm font-bold text-foreground">
                Assign Designation, Template & Data Scope
              </p>
              <div>
                <label className="text-xs font-medium text-foreground">Staff Member</label>
                <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
                  <SelectTrigger className="mt-1 h-10 w-full rounded-xl border-border/80 bg-white px-3.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue placeholder="Select staff member" />
                  </SelectTrigger>
                  <SelectContent>
                    {operationalStaff.map((s) => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">School Designation</label>
                <Select
                  value={assignDesigId || "__NONE__"}
                  onValueChange={(v) => setAssignDesigId(v === "__NONE__" ? "" : v)}
                >
                  <SelectTrigger className="mt-1 h-10 w-full rounded-xl border-border/80 bg-white px-3.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__NONE__" className="text-xs">None</SelectItem>
                    {designations
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <SelectItem key={d.id} value={d.id} className="text-xs">
                          {d.name} ({d.baseRole})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Permission Template</label>
                <Select
                  value={assignTemplateId || "__NONE__"}
                  onValueChange={(v) => setAssignTemplateId(v === "__NONE__" ? "" : v)}
                >
                  <SelectTrigger className="mt-1 h-10 w-full rounded-xl border-border/80 bg-white px-3.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__NONE__" className="text-xs">
                      Use Base Role Defaults
                    </SelectItem>
                    {templates
                      .filter((t) => t.isActive)
                      .map((t) => (
                        <SelectItem key={t.id} value={t.id} className="text-xs">
                          {t.name} ({t.baseRole})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Data Scope</label>
                <Select
                  value={assignScope}
                  onValueChange={(v) => setAssignScope(v as DataScopeLevel)}
                >
                  <SelectTrigger className="mt-1 h-10 w-full rounded-xl border-border/80 bg-white px-3.5 text-xs font-normal text-foreground shadow-2xs dark:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATA_SCOPE_LEVELS.map((level) => (
                      <SelectItem key={level} value={level} className="text-xs">
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={assignOverride}
                  onChange={(e) => setAssignOverride(e.target.checked)}
                  className="size-3.5 rounded border-border accent-primary"
                />
                Enable explicit staff-specific permission overrides
              </label>
              <button
                type="submit"
                disabled={saving || !selectedStaffId}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                Save Authorization Profile
              </button>
            </form>

            <div className="space-y-4 rounded-2xl border border-border/70 bg-white p-5 dark:bg-card">
              <p className="text-sm font-bold text-foreground">Draft permission configuration</p>
              {selectedStaff ? (
                <div className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-2 divide-x divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-white dark:bg-card">
                    <div className="p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Base Role (Fixed)
                      </p>
                      <p className="mt-1 font-semibold text-foreground">
                        {selectedStaff.role.replaceAll("_", " ")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Privacy Authority
                      </p>
                      <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
                        Independent (Privacy Controls)
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Permission Source
                      </p>
                      <p className="mt-1 font-semibold text-foreground">
                        {assignOverride
                          ? "Staff Override"
                          : selectedTemplate
                            ? `Template: ${selectedTemplate.name}`
                            : "Base Role Defaults"}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Effective Data Scope
                      </p>
                      <p className="mt-1 font-semibold text-primary">
                        {assignScope.replaceAll("_", " ")}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Narrow staff scopes are enforced only by resource-aware services. Other school-wide screens are denied. Existing teacher assignment limits remain in force.
                  </p>
                  <SavedPermissionPreview key={selectedStaff.id} membershipId={selectedStaff.id} />
                  <div>
                    <p className="font-semibold text-foreground">Draft modules (verify after saving)</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(selectedTemplate?.modulePermissions ?? selectedStaff.permissions).length > 0 ? (
                        (selectedTemplate?.modulePermissions ?? selectedStaff.permissions).map((p) => {
                          const [mod = p, level = ""] = p.split(":");
                          const label = `${mod
                            .split("_")
                            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                            .join(" ")}${level ? ` · ${level.charAt(0).toUpperCase() + level.slice(1).toLowerCase()}` : ""}`;
                          return (
                            <span
                              key={p}
                              className="rounded-full border border-border/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-foreground dark:bg-card"
                            >
                              {label}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-slate-600 dark:text-slate-300">
                          Standard defaults for {selectedStaff.role.replaceAll("_", " ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Select an operational staff member to preview effective permissions.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
