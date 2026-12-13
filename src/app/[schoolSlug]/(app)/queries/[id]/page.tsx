import Link from "next/link";
import { ArrowLeft, Clock3, MessageSquareText, UserRound, UserRoundCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { requireMembership } from "@/lib/auth";
import { formatSchoolDateTime } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { ConversationSearch } from "./ConversationSearch";
import { QueryActions } from "./query-actions";
import { hasModuleAccess } from "@/lib/staff-permissions";

export default async function QueryDetailPage({
  params,
}: {
  params: Promise<{ schoolSlug: string; id: string }>;
}) {
  const { schoolSlug, id } = await params;
  const membership = await requireMembership(schoolSlug);
  if (!isMemberRouteAllowed(membership, "queries")) notFound();

  const ticket = await prisma.supportTicket.findFirst({
    where: { id, schoolId: membership.schoolId },
    select: {
      id: true,
      ticketNo: true,
      subject: true,
      description: true,
      type: true,
      priority: true,
      status: true,
      source: true,
      parentName: true,
      parentPhone: true,
      complaintBy: true,
      createdAt: true,
      updatedAt: true,
      resolvedAt: true,
      student: {
        select: {
          admissionNo: true,
          fullName: true,
          enrollments: {
            where: { active: true, academicYear: { active: true } },
            take: 1,
            select: {
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
      },
      createdBy: { select: { firstName: true, lastName: true } },
      assignedTo: { select: { firstName: true, lastName: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          body: true,
          createdAt: true,
          isInternal: true,
          author: { select: { id: true, firstName: true, lastName: true, memberships: { where: { schoolId: membership.schoolId, isActive: true }, select: { role: true }, take: 1 } } },
        },
      },
    },
  });

  if (!ticket) notFound();

  await prisma.supportTicketRead.upsert({
    where: {
      ticketId_userId: {
        ticketId: ticket.id,
        userId: membership.userId,
      },
    },
    create: {
      schoolId: membership.schoolId,
      ticketId: ticket.id,
      userId: membership.userId,
    },
    update: {
      readAt: new Date(),
    },
  });

  const enrollment = ticket.student?.enrollments[0];
  const creator = [ticket.createdBy?.firstName, ticket.createdBy?.lastName].filter(Boolean).join(" ") || null;
  const assignee = [ticket.assignedTo?.firstName, ticket.assignedTo?.lastName].filter(Boolean).join(" ") || "Unassigned";
  const canReply = hasModuleAccess(membership, "SUPPORT", "MANAGE");

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Support workspace"
        title="Query conversation"
        description="Review the complete request, conversation history, ownership, and next action."
        actions={<Button asChild variant="outline"><Link href={`/${schoolSlug}/queries`}><ArrowLeft className="size-4" />Back to queries</Link></Button>}
      />

      <header className="premium-hero relative overflow-hidden rounded-3xl border border-primary/15 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Badge variant="outline" className="border-primary/20 bg-background/70 text-primary">{ticket.ticketNo}</Badge>
            <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />{formatSchoolDateTime(ticket.createdAt)}</span>
            <Badge variant="secondary">{ticket.source.replaceAll("_", " ")}</Badge>
          </div>
          <h1 className="mt-4 max-w-4xl text-2xl font-black tracking-tight sm:text-3xl">{ticket.subject}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant="outline">{ticket.type.replaceAll("_", " ")}</Badge>
            <Badge variant={ticket.priority === "URGENT" ? "destructive" : ticket.priority === "HIGH" ? "warning" : "secondary"}>{ticket.priority}</Badge>
            <Badge variant={ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? "success" : "secondary"}>{ticket.status.replaceAll("_", " ")}</Badge>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="premium-card rounded-3xl border border-border/70 p-5 sm:p-7">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><MessageSquareText className="size-5" /></div><div><h2 className="font-bold">Original query</h2><p className="text-xs text-muted-foreground">The requester&apos;s initial description</p></div></div>
            <p className="mt-5 whitespace-pre-wrap rounded-2xl bg-muted/35 p-4 text-sm leading-7 text-foreground">{ticket.description}</p>
          </section>

          <section className="premium-card rounded-3xl border border-border/70 p-5 sm:p-7">
            <h2 className="font-bold">Conversation</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Parent-visible replies and staff-only internal notes are shown here.
            </p>
            <ConversationSearch showVisibility={ticket.source==="PARENT_QR"} messages={ticket.messages.map(m=>({id:m.id,body:m.body,createdAt:formatSchoolDateTime(m.createdAt),author:[m.author.firstName,m.author.lastName].filter(Boolean).join(" ")||"School user",internal:m.isInternal,fromAdmin:m.author.memberships.some(item=>["SUPER_ADMIN","SCHOOL_ADMIN"].includes(item.role))}))}/>
          </section>
        </div>

        <div className="space-y-6">
          <section className="premium-card rounded-3xl border border-border/70 p-5 sm:p-6">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><UserRound className="size-5" /></div><h2 className="font-bold">Query details</h2></div>
            <dl className="mt-5 divide-y divide-border/60 text-sm">
              <div className="py-3 first:pt-0"><dt className="text-xs text-muted-foreground">Student</dt><dd className="mt-1 font-semibold">{ticket.student?.fullName || "Not linked"}</dd></div>
              <div className="py-3"><dt className="text-xs text-muted-foreground">Admission no.</dt><dd className="mt-1 font-semibold">{ticket.student?.admissionNo || "Not available"}</dd></div>
              <div className="py-3"><dt className="text-xs text-muted-foreground">Class and section</dt><dd className="mt-1 font-semibold">{[enrollment?.class.name, enrollment?.section.name].filter(Boolean).join(" · ") || "Not available"}</dd></div>
              <div className="py-3"><dt className="text-xs text-muted-foreground">Raised by</dt><dd className="mt-1 font-semibold">{ticket.complaintBy ? `${ticket.complaintBy.toLowerCase()} · ` : ""}{ticket.parentName || creator || "School user"}</dd></div>
              <div className="py-3"><dt className="text-xs text-muted-foreground">Assigned to</dt><dd className="mt-1 font-semibold">{assignee}</dd></div>
              {ticket.parentPhone && <div className="py-3"><dt className="text-xs text-muted-foreground">Contact</dt><dd className="mt-1 font-semibold">{ticket.parentPhone}</dd></div>}
              <div className="py-3 pb-0"><dt className="text-xs text-muted-foreground">Last updated</dt><dd className="mt-1 font-semibold">{formatSchoolDateTime(ticket.updatedAt)}</dd></div>
            </dl>
          </section>

          <section className="premium-card rounded-3xl border border-border/70 p-5 sm:p-6">
            <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><UserRoundCheck className="size-5" /></div><h2 className="font-bold">{canReply ? "Manage query" : "Query access"}</h2></div>
            {canReply ? (
              <div className="mt-4">
                <QueryActions
                  ticketId={ticket.id}
                  schoolSlug={schoolSlug}
                  status={ticket.status}
                  isParentQuery={ticket.source === "PARENT_QR"}
                />
              </div>
            ) : (
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                View only. Only Super Admin and School Admin can reply or change the query status.
              </p>
            )}
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
