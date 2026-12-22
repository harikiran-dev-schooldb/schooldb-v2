"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Award, Download, FileBadge, FileCheck2, FileText, GraduationCap, IdCard, Loader2, Plus, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { refreshTable } from "@/lib/table-event";

import type { StudentProfileData } from "./StudentProfile";

type StudentDocument = {
  id: string;
  type: string;
  name: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  notes: string | null;
  visibleToFamily: boolean;
  createdAt: string;
};

const documentTypes = [
  ["AADHAAR", "Aadhaar card"],
  ["BIRTH_CERTIFICATE", "Birth certificate"],
  ["PREVIOUS_SCHOOL_RECORD", "Previous-school record"],
  ["TRANSFER_CERTIFICATE", "Transfer certificate"],
  ["MEDICAL_RECORD", "Medical record"],
  ["STUDENT_PHOTO", "Student photo"],
  ["OTHER", "Other document"],
] as const;

const certificates = [
  { type: "id-card", label: "Student ID card", detail: "Print-ready school identity card", icon: IdCard },
  { type: "bonafide", label: "Bonafide certificate", detail: "Confirms current enrollment", icon: Award },
  { type: "study", label: "Study certificate", detail: "Academic enrollment certificate", icon: GraduationCap },
  { type: "transfer", label: "Transfer certificate", detail: "Available after TC is issued", icon: FileBadge },
] as const;

function bytesLabel(value: number) {
  return value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function documentTypeLabel(value: string) {
  return documentTypes.find(([type]) => type === value)?.[1] ?? "Document";
}

export function StudentDocumentsTab({ student }: { student: StudentProfileData }) {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<StudentDocument | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [type, setType] = useState("AADHAAR");
  const [visibleToFamily, setVisibleToFamily] = useState(false);

  const loadDocuments = useCallback(async () => {
    try {
      const response = await fetch(`/api/v1/students/${student.id}/documents`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load documents");
      setDocuments(result.data ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load documents");
    } finally {
      setLoading(false);
    }
  }, [student.id]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadDocuments(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadDocuments]);

  async function uploadDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("type", type);
    form.set("visibleToFamily", String(visibleToFamily));
    try {
      setSaving(true);
      const response = await fetch(`/api/v1/students/${student.id}/documents`, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Upload failed");
      toast.success("Document uploaded securely");
      refreshTable("student-documents");
      setDialogOpen(false);
      setVisibleToFamily(false);
      setFileName("");
      await loadDocuments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateFamilyVisibility(document: StudentDocument, visible: boolean) {
    try {
      setUpdatingId(document.id);
      const response = await fetch(`/api/v1/students/${student.id}/documents/${document.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibleToFamily: visible }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Update failed");
      setDocuments((current) => current.map((item) => item.id === document.id ? { ...item, visibleToFamily: visible } : item));
      toast.success(visible ? "Document shared with family" : "Family access removed");
      refreshTable("student-documents");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  async function deleteDocument(document: StudentDocument) {
    try {
      setDeletingId(document.id);
      const response = await fetch(`/api/v1/students/${student.id}/documents/${document.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Delete failed");
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setDocumentToDelete(null);
      toast.success("Document deleted");
      refreshTable("student-documents");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="premium-card flex flex-col gap-3 rounded-2xl border border-border/85 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
            <ShieldCheck className="size-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Documents &amp; certificates</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Keep student records private and generate official, print-ready school documents.
            </p>
          </div>
        </div>
        <Button size="sm" className="h-11 sm:h-8" onClick={() => setDialogOpen(true)}>
          <Plus className="size-4" /> Add document
        </Button>
      </div>

      <Card className="premium-card overflow-hidden rounded-2xl border border-border/85">
        <CardHeader className="border-b border-border/75 bg-muted/30 py-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
              <FileCheck2 className="size-3.5" />
            </span>
            Secure student records
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="grid gap-3.5 p-4 md:grid-cols-2">{[1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-slate-200/90 dark:bg-slate-800/80" />)}</div>
          ) : documents.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                <FileText className="size-5" />
              </div>
              <p className="mt-3 text-sm font-semibold">No documents uploaded</p>
              <p className="mt-1 text-xs text-muted-foreground">Add Aadhaar, birth certificate, or previous-school records.</p>
            </div>
          ) : (
            <div className="grid gap-3 p-3.5 lg:grid-cols-2">
              {documents.map((document) => (
                <div
                  key={document.id}
                  className="group rounded-2xl border border-border/80 bg-card p-3.5 transition hover:border-primary/35 hover:shadow-sm"
                >
                  <div className="flex gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <FileText className="size-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">{document.name}</p>
                        {document.visibleToFamily && <Badge variant="success">Family visible</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{documentTypeLabel(document.type)} · {bytesLabel(document.sizeBytes)} · {new Date(document.createdAt).toLocaleDateString("en-IN")}</p>
                      {document.notes && <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{document.notes}</p>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/75 pt-2.5">
                    <label className="mr-auto flex min-h-11 items-center gap-2 text-xs font-medium text-muted-foreground sm:min-h-8">
                      <Switch checked={document.visibleToFamily} disabled={updatingId === document.id} onCheckedChange={(checked) => void updateFamilyVisibility(document, checked)} /> Family access
                    </label>
                    <Button asChild size="sm" variant="outline" className="h-11 sm:h-8">
                      <a href={`/api/v1/students/${student.id}/documents/${document.id}/download`} target="_blank" rel="noreferrer"><Download className="size-3.5" /> Open</a>
                    </Button>
                    <Button size="sm" variant="ghost" className="h-11 text-destructive hover:text-destructive sm:h-8" disabled={deletingId === document.id} onClick={() => setDocumentToDelete(document)}>
                      {deletingId === document.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div>
        <div className="mb-2.5">
          <h3 className="text-sm font-semibold">Generate certificates</h3>
          <p className="text-xs text-muted-foreground">Open a print-ready document using the latest student and enrollment details.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {certificates.map((certificate) => {
            const disabled = certificate.type === "transfer" && student.status !== "TC_ISSUED";
            const Icon = certificate.icon;
            const content = (
              <>
                <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="size-4.5" />
                </div>
                <p className="mt-2.5 text-sm font-semibold">{certificate.label}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{certificate.detail}</p>
              </>
            );
            const className = `premium-card rounded-2xl border border-border/85 p-3.5 transition ${disabled ? "cursor-not-allowed opacity-50" : "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"}`;

            return disabled ? (
              <div key={certificate.type} aria-disabled="true" className={className}>{content}</div>
            ) : (
              <Link key={certificate.type} href={`/${schoolSlug}/students/${student.id}/certificates/${certificate.type}`} className={className}>{content}</Link>
            );
          })}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}><DialogContent><DialogHeader><DialogTitle>Upload student document</DialogTitle><DialogDescription>PDF, JPG, PNG, or WebP up to 5 MB. Files remain private unless family access is enabled.</DialogDescription></DialogHeader><form onSubmit={uploadDocument} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="document-name">Document name</Label><Input id="document-name" name="name" placeholder="e.g. Aadhaar card - front and back" maxLength={120} required /></div>
        <div className="space-y-2"><Label>Document type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{documentTypes.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition hover:border-primary/40 hover:bg-primary/[0.03]"><UploadCloud className="size-7 text-primary" /><span className="mt-2 text-sm font-semibold">{fileName || "Choose or photograph document"}</span><span className="mt-1 text-xs text-muted-foreground">PDF or image · maximum 5 MB</span><input name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(event) => setFileName(event.target.files?.[0]?.name || "")} required /></label>
        <div className="space-y-2"><Label htmlFor="document-notes">Notes (optional)</Label><Textarea id="document-notes" name="notes" maxLength={500} placeholder="Add verification notes or document details" /></div>
        <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-4"><div><Label htmlFor="family-visible">Student/parent access</Label><p className="mt-1 text-xs text-muted-foreground">Allow linked family accounts to open this document.</p></div><Switch id="family-visible" checked={visibleToFamily} onCheckedChange={setVisibleToFamily} /></div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />} {saving ? "Uploading..." : "Upload securely"}</Button></DialogFooter>
      </form></DialogContent></Dialog>

      <ConfirmDialog
        open={Boolean(documentToDelete)}
        onOpenChange={(open) => {
          if (!open && deletingId === null) setDocumentToDelete(null);
        }}
        tone="destructive"
        eyebrow="Secure document"
        title="Delete this student document?"
        description={documentToDelete?.name ?? "Selected student document"}
        details={documentToDelete ? [
          { label: "Document type", value: documentTypeLabel(documentToDelete.type) },
          { label: "File size", value: bytesLabel(documentToDelete.sizeBytes) },
        ] : []}
        consequence="The file will be permanently removed from the student's record and cannot be recovered."
        confirmLabel="Delete document"
        pending={deletingId !== null}
        onConfirm={() => {
          if (documentToDelete) void deleteDocument(documentToDelete);
        }}
      />
    </div>
  );
}
