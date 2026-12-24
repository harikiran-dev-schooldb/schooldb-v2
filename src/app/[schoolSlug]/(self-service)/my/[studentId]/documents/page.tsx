import { Download, FileText } from "lucide-react";

import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getStudentDocumentsPageData } from "@/features/self-service/service";
import { requireStudentAccess } from "@/lib/student-access";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";

function bytesLabel(value: number) {
  return value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function StudentDocumentsPage({ params, searchParams }: { params: Promise<{ schoolSlug: string; studentId: string }>; searchParams: Promise<{ type?: string; page?: string }> }) {
  const { schoolSlug, studentId } = await params;
  const { membership } = await requireStudentAccess(schoolSlug, studentId);
  const query = await searchParams;
  const { options, type, total, pagination, documents } = await getStudentDocumentsPageData({
    schoolId: membership.schoolId,
    studentId,
    type: query.type,
    page: query.page,
  });

  return (
    <SelfServicePage title="Documents" description="View and download records shared by your school.">
      <WorkspaceFilters filters={[{ name: "type", label: "Document type", value: type, options }]} />
      {documents.length ? <div className="grid gap-4 md:grid-cols-2">{documents.map((document) => <Card key={document.id} className="rounded-xl border-border/70 bg-card shadow-sm"><CardContent className="p-5"><div className="flex gap-4"><div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"><FileText className="size-5" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-bold">{document.name}</h3><Badge variant="success">School shared</Badge></div><p className="mt-1 text-xs text-muted-foreground">{bytesLabel(document.sizeBytes)} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(document.createdAt)}</p>{document.notes && <p className="mt-3 text-sm leading-6 text-muted-foreground">{document.notes}</p>}</div></div><Button asChild variant="outline" className="mt-5 w-full"><a href={`/api/v1/students/${studentId}/documents/${document.id}/download`} target="_blank" rel="noreferrer"><Download className="size-4" /> Open document</a></Button></CardContent></Card>)}</div> : <Card><CardContent className="p-0"><SelfServiceEmptyState icon={FileText} title="No documents shared" description="Documents approved by the school will appear here." className="min-h-56" /></CardContent></Card>}
      <WorkspacePagination page={pagination.page} pages={pagination.pages} total={total} />
    </SelfServicePage>
  );
}
