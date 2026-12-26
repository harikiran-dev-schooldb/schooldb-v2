import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEFAULT_CERTIFICATE_SETTING, renderCertificateContent } from "@/features/students/certificate-settings";
import { CertificateIssueActions } from "@/features/students/components/certificates/CertificateIssueActions";
import { PrintDocumentButton } from "@/features/students/components/profile/PrintDocumentButton";
import { StudentIdCard } from "@/features/students/components/id-cards/StudentIdCard";
import { requireTenant } from "@/lib/auth";
import { getStudentCertificatePageData } from "@/features/students/service";
import { idCardBackImageUrl, publicSchoolLogoUrl } from "@/lib/school-branding";

type Props = { params: Promise<{ schoolSlug: string; id: string; type: string }>; searchParams: Promise<{ issueId?: string }> };
const validTypes = new Set(["id-card", "bonafide", "study", "transfer"]);

function dateLabel(value: Date | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "long", year: "numeric" }).format(value)
    : "—";
}

export default async function StudentCertificatePage({ params, searchParams }: Props) {
  const [{ schoolSlug, id, type: rawType }, filters] = await Promise.all([params, searchParams]);
  const type = rawType.toLowerCase();
  if (!validTypes.has(type)) notFound();
  const tenant = await requireTenant(schoolSlug);
  const issueType = type === "bonafide" ? "BONAFIDE" : type === "study" ? "STUDY" : type === "transfer" ? "TRANSFER" : null;
  const { student, issue } = await getStudentCertificatePageData({
    schoolId: tenant.schoolId,
    studentId: id,
    issueId: filters.issueId,
    issueType,
  });
  if (!student || (type === "transfer" && student.status !== "TC_ISSUED")) notFound();

  const enrollment = student.enrollments[0];
  const studentName = student.fullName || "Student";
  const className = enrollment ? `${enrollment.class.name} – ${enrollment.section.name}` : "—";
  const certificateNo = issue?.certificateNo ?? "DRAFT — NOT YET ISSUED";
  const studentHref = `/${schoolSlug}/students/${id}`;

  if (type === "id-card") {
    return (
      <div className="min-h-screen bg-muted/40 p-4 sm:p-6 print:bg-white print:p-0">
        <div className="mx-auto mb-6 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/95 px-4 py-3 shadow-sm backdrop-blur-md print:hidden">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm" className="rounded-full px-3.5">
              <Link href={studentHref}><ArrowLeft className="size-3.5" /> Back to student</Link>
            </Button>
            <div className="hidden sm:block">
              <p className="text-xs font-semibold text-foreground">Student ID Card</p>
              <p className="font-mono text-[11px] text-muted-foreground">{student.admissionNo}</p>
            </div>
          </div>
          <PrintDocumentButton />
        </div>
        <main className="id-card-print mx-auto max-w-2xl">
          <StudentIdCard
            school={{
              ...student.school,
              logo: publicSchoolLogoUrl(schoolSlug, student.school.logo),
            }}
            setting={student.school.idCardSetting ? {
              orientation: student.school.idCardSetting.orientation,
              widthMm: Number(student.school.idCardSetting.widthMm),
              heightMm: Number(student.school.idCardSetting.heightMm),
              showBack: student.school.idCardSetting.showBack,
              backImageUrl: idCardBackImageUrl(
                schoolSlug,
                student.school.idCardSetting.backImageUrl,
                student.school.idCardSetting.updatedAt,
              ),
              backContent: student.school.idCardSetting.backContent,
            } : undefined}
            student={{
              admissionNo: student.admissionNo,
              fullName: student.fullName,
              imageUrl: student.imageUrl,
              fatherName: student.fatherName,
              motherName: student.motherName,
              guardianName: student.guardianName,
              guardianPhone: student.guardianPhone,
              fatherPhone: student.fatherPhone,
              motherPhone: student.motherPhone,
              alternatePhone: student.alternatePhone,
              phone: student.phone,
              address: student.address,
              bloodGroup: student.bloodGroup,
              enrollment: enrollment ? {
                academicYear: enrollment.academicYear.name,
                className: enrollment.class.name,
                sectionName: enrollment.section.name,
                rollNo: enrollment.rollNo,
              } : null,
            }}
          />
        </main>
      </div>
    );
  }

  const title = type === "bonafide" ? "Bonafide Certificate" : type === "study" ? "Study Certificate" : "Transfer Certificate";
  const linkedParentName = [student.parentLinks[0]?.parentUser.firstName, student.parentLinks[0]?.parentUser.lastName].filter(Boolean).join(" ");
  const parentName = student.guardianName || student.fatherName || student.motherName || linkedParentName || "Not provided";
  const setting = student.school.certificateSetting ?? DEFAULT_CERTIFICATE_SETTING;
  const template = type === "bonafide" ? setting.bonafideContent : type === "study" ? setting.studyContent : setting.transferContent;
  const certificateContent = renderCertificateContent(template, {
    studentName,
    parentName,
    admissionNo: student.admissionNo,
    schoolName: student.school.name,
    className,
    academicYear: enrollment?.academicYear.name ?? "current academic year",
    dateOfBirth: dateLabel(student.dob),
    joinedDate: dateLabel(student.joinedDate),
    leavingDate: dateLabel(student.statusChangedAt),
    remarks: student.statusRemarks || "Transfer certificate issued",
  });

  return (
    <div className="min-h-screen bg-muted/40 p-4 sm:p-6 print:bg-white print:p-0">
      <div className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/95 px-4 py-3 shadow-sm backdrop-blur-md print:hidden">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm" className="rounded-full px-3.5">
            <Link href={studentHref}><ArrowLeft className="size-3.5" /> Back to student</Link>
          </Button>
          <div className="hidden sm:block">
            <p className="text-xs font-semibold text-foreground">{title}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{student.admissionNo} · {studentName}</p>
          </div>
        </div>
        {issueType ? <CertificateIssueActions studentId={id} type={issueType} issueId={issue?.id} cancelled={issue?.status === "CANCELLED"} /> : null}
      </div>
      <main className="certificate-print theme-force-light mx-auto min-h-[1050px] max-w-4xl border-[10px] border-double border-slate-900 bg-white px-16 py-14 text-slate-950 shadow-2xl print:min-h-screen print:shadow-none">
        <header className="border-b-2 border-slate-900 pb-8 text-center"><p className="text-3xl font-black uppercase tracking-tight">{student.school.name}</p><p className="mt-2 text-xs font-bold uppercase tracking-[0.35em] text-slate-500">{setting.headerSubtitle}</p></header>
        <div className="mt-6 flex justify-between text-xs font-semibold"><span>Certificate No: {certificateNo}</span><span>Date: {dateLabel(issue?.issuedAt ?? new Date())}</span></div>
        <h1 className="mt-16 text-center text-2xl font-black uppercase tracking-[0.18em] underline decoration-2 underline-offset-8">{title}</h1>
        <div className="mt-16 whitespace-pre-line text-lg leading-10">{certificateContent}</div>
        <footer className="mt-36">
          {setting.footerNote ? <p className="mb-20 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">{setting.footerNote}</p> : null}
          <div className="ml-auto w-64 text-center text-sm font-semibold"><div className="mb-3 border-t border-slate-900" />{setting.signatoryLabel}</div>
        </footer>
      </main>
    </div>
  );
}
