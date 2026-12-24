import { CheckCheck, LockKeyhole, MessageCircleMore, Send } from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/self-service-format";
import { createParentTeacherThread, markParentTeacherThreadRead, replyParentTeacherThread, setParentTeacherThreadClosed } from "./actions";

type Thread = {
  id: string; subject: string; status: string; studentId: string; parentUserId: string; teacherUserId: string;
  lastMessageAt: Date; parentLastReadAt: Date | null; teacherLastReadAt: Date | null;
  student: { fullName: string | null; admissionNo: string };
  parent: { firstName: string | null; lastName: string | null };
  teacher: { firstName: string | null; lastName: string | null };
  messages: Array<{ id: string; senderUserId: string; body: string; createdAt: Date; sender: { firstName: string | null; lastName: string | null } }>;
};

type TeacherOption = { studentId: string; studentName: string; teacherUserId: string; teacherName: string };

export function ParentTeacherInbox({ schoolSlug, currentUserId, role, threads, teacherOptions = [], selfService = false }: { schoolSlug: string; currentUserId: string; role: string; threads: Thread[]; teacherOptions?: TeacherOption[]; selfService?: boolean }) {
  const content = <div className="space-y-5">
    {role === "PARENT" && teacherOptions.length > 0 ? <Card className="border-primary/15 bg-gradient-to-br from-primary/[0.06] to-background"><CardHeader><CardTitle className="flex items-center gap-2"><MessageCircleMore className="size-5 text-primary" /> Start a conversation</CardTitle><CardDescription>Messages go to the student&apos;s active class teacher. Keep the subject focused and avoid sharing OTPs or passwords.</CardDescription></CardHeader><CardContent><form action={createParentTeacherThread.bind(null, schoolSlug)} className="grid gap-3 md:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Student and teacher<select name="studentTeacher" className="h-11 rounded-xl border bg-background px-3" required>{teacherOptions.map((item) => <option key={`${item.studentId}:${item.teacherUserId}`} value={`${item.studentId}:${item.teacherUserId}`}>{item.studentName} · {item.teacherName}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">Subject<input name="subject" required minLength={3} maxLength={180} className="h-11 rounded-xl border bg-background px-3" placeholder="Attendance, homework, wellbeing…" /></label><label className="grid gap-1.5 text-sm font-medium md:col-span-2">Message<textarea name="body" required maxLength={4000} rows={4} className="rounded-xl border bg-background p-3" placeholder="Write your message" /></label><Button className="md:col-span-2 md:justify-self-start"><Send className="size-4" /> Send to class teacher</Button></form></CardContent></Card> : null}

    {threads.length === 0 ? <SelfServiceEmptyState icon={MessageCircleMore} title="No conversations yet" description={role === "PARENT" ? (teacherOptions.length > 0 ? "Use the form above to send a private message to your child's class teacher." : "No active class teacher is linked yet. Contact the school office if you need assistance.") : "Parent conversations assigned to you will appear here once families start a thread from the Parent Portal."} /> : threads.map((thread) => {
      const readAt = role === "PARENT" ? thread.parentLastReadAt : thread.teacherLastReadAt;
      const unread = !readAt || thread.lastMessageAt > readAt;
      return <Card key={thread.id} className={unread ? "border-primary/30 shadow-sm" : "border-border/70"}><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><CardTitle>{thread.subject}</CardTitle>{unread ? <Badge>New</Badge> : null}<Badge variant={thread.status === "OPEN" ? "success" : "secondary"}>{thread.status}</Badge></div><CardDescription className="mt-1.5">{thread.student.fullName ?? "Student"} · {thread.student.admissionNo} · Parent: {personName(thread.parent)} · Teacher: {personName(thread.teacher)}</CardDescription></div><div className="flex gap-2">{unread ? <form action={markParentTeacherThreadRead.bind(null, schoolSlug, thread.id)}><Button size="sm" variant="outline"><CheckCheck className="size-4" /> Mark read</Button></form> : null}<form action={setParentTeacherThreadClosed.bind(null, schoolSlug, thread.id, thread.status === "OPEN")}><Button size="sm" variant="outline"><LockKeyhole className="size-4" />{thread.status === "OPEN" ? "Close" : "Reopen"}</Button></form></div></div></CardHeader><CardContent className="space-y-4"><div className="max-h-96 space-y-3 overflow-auto rounded-2xl bg-muted/25 p-3">{thread.messages.map((message) => <div key={message.id} className={`flex ${message.senderUserId === currentUserId ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.senderUserId === currentUserId ? "bg-primary text-primary-foreground" : "border bg-background"}`}><p className="text-xs font-semibold opacity-75">{message.senderUserId === currentUserId ? "You" : personName(message.sender)}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p><p className="mt-1 text-[10px] opacity-65">{formatDate(message.createdAt)}</p></div></div>)}</div>{thread.status === "OPEN" ? <form action={replyParentTeacherThread.bind(null, schoolSlug)} className="flex gap-2"><input type="hidden" name="threadId" value={thread.id} /><input name="body" required maxLength={4000} className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-3" placeholder="Write a reply" aria-label={`Reply to ${thread.subject}`} /><Button><Send className="size-4" /><span className="sr-only sm:not-sr-only">Reply</span></Button></form> : <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">This conversation is closed. Reopen it to send another message.</p>}</CardContent></Card>;
    })}
  </div>;

  return selfService ? <SelfServicePage title="Parent–Teacher Inbox" description="Private conversations about your linked students.">{content}</SelfServicePage> : <PageContainer><PageHeader title="Parent–Teacher Inbox" description="Private, school-scoped conversations between families and class teachers." />{content}</PageContainer>;
}

function personName(person: { firstName: string | null; lastName: string | null }) {
  return [person.firstName, person.lastName].filter(Boolean).join(" ") || "SchoolDB user";
}
