import { StaffEmailVerification } from "@/features/settings/StaffEmailVerification";
import { staffEmailDisplay } from "@/features/auth/staff-email-policy";
import { STAFF_EMAIL_ROLES } from "@/features/auth/staff-email.service";
import { DirectUpiSettingsCard } from "@/features/online-payments/components/DirectUpiSettingsCard";
import { OnlinePaymentGatewaysCard } from "@/features/online-payments/components/OnlinePaymentGatewaysCard";
import { PartialPaymentSettingsCard } from "@/features/online-payments/components/PartialPaymentSettingsCard";
import { VirtualAccountSettingsCard } from "@/features/online-payments/components/VirtualAccountSettingsCard";
import { isCashfreeConfigured } from "@/features/online-payments/cashfree";
import { isEasebuzzConfigured } from "@/features/online-payments/easebuzz";
import { AccountSettingsPage } from "@/features/settings/AccountSettingsPage";
import { PendingProfileImageApprovals } from "@/features/settings/PendingProfileImageApprovals";
import {
  canReviewStudentProfileImages,
  canSubmitOwnProfileImage,
} from "@/features/settings/profile-image-policy";
import { requireCurrentTeacher, requireMembership } from "@/lib/auth";
import { isRouteAllowed } from "@/lib/route-access";
import { listPendingStudentProfileImageRequests } from "@/features/settings/service";
import Link from "next/link";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy";

function displayRole(role: string, designation: string | null) {
  if (role === "SCHOOL_ADMIN" && /principal/i.test(designation ?? "")) {
    return designation ?? "Principal";
  }
  return role
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const membership = await requireMembership(schoolSlug);
  const canApproveImages = isRouteAllowed(membership.school,"students")&&canReviewStudentProfileImages(membership.role);
  const canManagePayments = isRouteAllowed(membership.school,"fees/plans")&&["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role);
  const [teacher, pendingImageRequests] = await Promise.all([
    membership.role === "TEACHER"
      ? requireCurrentTeacher(membership.schoolId)
      : Promise.resolve(null),
    canApproveImages
      ? listPendingStudentProfileImageRequests(membership.schoolId)
      : Promise.resolve([]),
  ]);
  const name =
    teacher?.fullName ||
    [membership.user.firstName, membership.user.lastName]
      .filter(Boolean)
      .join(" ") ||
    "SchoolDB user";
  const canUploadImage = canSubmitOwnProfileImage(membership.role);
  return (
    <AccountSettingsPage
      schoolSlug={schoolSlug}
      schoolName={membership.school.name}
      name={name}
      roleLabel={displayRole(membership.role, membership.designation)}
      designation={teacher?.designation ?? membership.designation}
      imageUrl={teacher?.imageUrl ?? membership.user.imageUrl}
      canUploadImage={canUploadImage}
      notificationsHref={`/${schoolSlug}/notification-inbox`}
      details={[
        ...(teacher
          ? [
              { label: "Employee ID", value: teacher.employeeId },
              { label: "Email", value: teacher.email ?? membership.user.email },
              { label: "Phone", value: teacher.phone ?? membership.user.phone ?? "" },
            ]
          : [
              { label: "Email", value: membership.user.email },
              { label: "Phone", value: membership.user.phone ?? "" },
            ]),
        { label: "School", value: membership.school.name },
      ]}
    >
      {canManageSchoolPrivacy(membership) ? (
        <Link href={`/${schoolSlug}/privacy-security`} className="block rounded-2xl border border-primary/20 bg-primary/5 p-5 transition hover:border-primary/40">
          <p className="font-bold">Privacy & Security</p>
          <p className="mt-1 text-sm text-muted-foreground">Manage authentication methods, migration readiness, and SchoolDB Private Data Vault preparation.</p>
        </Link>
      ) : null}
      {STAFF_EMAIL_ROLES.some(role=>role===membership.role)&&<StaffEmailVerification schoolSlug={schoolSlug} email={staffEmailDisplay(membership).email} status={staffEmailDisplay(membership).emailStatus}/>}
      {membership.role === "SUPER_ADMIN" ? (
        <OnlinePaymentGatewaysCard
          schoolSlug={schoolSlug}
          initialCashfreeEnabled={membership.school.cashfreeEnabled}
          initialEasebuzzEnabled={membership.school.easebuzzEnabled}
          cashfreeConfigured={isCashfreeConfigured()}
          easebuzzConfigured={isEasebuzzConfigured()}
        />
      ) : null}
      {canManagePayments ? (
        <>
          <PartialPaymentSettingsCard
            schoolSlug={schoolSlug}
            initialAllowPartialTermPayments={
              membership.school.allowPartialTermPayments
            }
          />
          <DirectUpiSettingsCard
            schoolSlug={schoolSlug}
            schoolName={membership.school.name}
            initialEnabled={membership.school.directUpiEnabled}
            initialUpiId={membership.school.directUpiId ?? ""}
            initialPayeeName={membership.school.directUpiPayeeName ?? membership.school.name}
          />
          <VirtualAccountSettingsCard
            initialEnabled={membership.school.virtualAccountEnabled}
            initialPrefix={membership.school.virtualAccountPrefix ?? ""}
            initialIfsc={membership.school.virtualAccountIfsc ?? ""}
            initialBankName={membership.school.virtualAccountBankName ?? ""}
            initialUpiSuffix={membership.school.virtualUpiSuffix ?? ""}
          />
        </>
      ) : null}
      {canApproveImages ? (
        <PendingProfileImageApprovals
          schoolSlug={schoolSlug}
          requests={pendingImageRequests.map((request) => ({
            id: request.id,
            studentName:
              request.student.fullName || request.student.admissionNo,
            admissionNo: request.student.admissionNo,
            submittedAt: request.createdAt.toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            }),
          }))}
        />
      ) : null}
    </AccountSettingsPage>
  );
}
