import { apiHandler } from "@/lib/api";
import { requireSynchronousFinancialExport } from "@/features/finance-governance/export-access";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { requireRoleStrict as requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSchoolReportWorkbook, safeReportFilename } from "@/lib/reports/excel";
import { studentTermBalances, matchesStudentTermStatus, STUDENT_TERM_STATUSES, type StudentTermStatus } from "@/features/reports/student-term-balances";
import { EXPORT_QUERY_ROW_LIMIT, exportRowLimitResponse } from "@/lib/reports/limits";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ schoolSlug: string }> }) {
  return apiHandler(async () => {
  const { schoolSlug } = await params;
  const tenant = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  await requireSynchronousFinancialExport(schoolSlug);
  const q = request.nextUrl.searchParams;
  const academicYearId = q.get("academicYearId") || undefined;
  const installmentName = q.get("installmentName")?.trim() || undefined;
  const paymentStatus = q.get("paymentStatus") || "ALL";
  if (!["ALL", "OUTSTANDING", "PENDING", "PARTIAL", "PAID", "WAIVED"].includes(paymentStatus)) return NextResponse.json({ error: "Invalid payment status." }, { status: 400 });
  const studentStatus = q.get("studentPaymentStatus") || "ALL";
  if (!(STUDENT_TERM_STATUSES as readonly string[]).includes(studentStatus)) return NextResponse.json({ error: "Invalid student payment status." }, { status: 400 });
  if (studentStatus !== "ALL" && paymentStatus !== "ALL") return NextResponse.json({ error: "Choose either student or installment payment status." }, { status: 400 });
  const syllabusId = q.get("syllabusId") || undefined;
  const branchId = q.get("branchId") || undefined;
  const classId = q.get("classId") || undefined;
  const sectionId = q.get("sectionId") || undefined;

  const school = await prisma.school.findFirst({ where: { id: tenant.schoolId, slug: schoolSlug }, select: { name: true } });
  if (!school) return NextResponse.json({ error: "School not found." }, { status: 404 });

  const year = academicYearId
    ? await prisma.academicYear.findFirst({ where: { id: academicYearId, schoolId: tenant.schoolId }, select: { id: true, name: true } })
    : await prisma.academicYear.findFirst({ where: { schoolId: tenant.schoolId, active: true }, select: { id: true, name: true } });
  if (!year) return NextResponse.json({ error: "Academic year not found." }, { status: 404 });

  const where: Prisma.StudentFeeInstallmentWhereInput = {
    ...(installmentName ? { name: installmentName } : {}),
    ...(paymentStatus === "OUTSTANDING" ? { status: { in: ["PENDING", "PARTIAL"] } } : paymentStatus === "PENDING" ? { status: "PENDING" } : paymentStatus === "PARTIAL" ? { status: "PARTIAL" } : paymentStatus === "PAID" ? { status: "PAID" } : paymentStatus === "WAIVED" ? { status: "WAIVED" } : {}),
    studentFeeItem: { studentFee: { schoolId: tenant.schoolId, active: true, feePlan: { academicYearId: year.id }, studentEnrollment: { active: true, student: { status: "ACTIVE" }, ...(classId ? { classId } : branchId ? { class: { branchId } } : syllabusId ? { class: { branch: { syllabusId } } } : {}), ...(sectionId ? { sectionId } : {}) } } },
  };
  const installments = await prisma.studentFeeInstallment.findMany({
    where, orderBy: [{ sequence: "asc" }, { studentFeeItem: { studentFee: { studentEnrollment: { class: { name: "asc" } } } } }],
    take: EXPORT_QUERY_ROW_LIMIT,
    select: { name: true, sequence: true, dueDate: true, status: true, amount: true, rteWaiver: true, concession: true, payableAmount: true, paidAmount: true,
      studentFeeItem: { select: { feeCategory: { select: { name: true } }, studentFee: { select: { feePlan: { select: { name: true } }, studentEnrollment: { select: { rollNo: true, student: { select: { id: true, admissionNo: true, fullName: true } }, class: { select: { name: true } }, section: { select: { name: true } } } } } } } } },
  });
  const limitResponse=exportRowLimitResponse(installments.length);
  if(limitResponse)return limitResponse;
  const allocations=installments.map(i=>{const e=i.studentFeeItem.studentFee.studentEnrollment;const payable=Number(i.payableAmount),paid=Number(i.paidAmount);return {studentId:e.student.id,admissionNo:e.student.admissionNo,student:e.student.fullName,className:e.class.name,sectionName:e.section.name,rollNo:e.rollNo,term:i.name,sequence:i.sequence,dueDate:i.dueDate,category:i.studentFeeItem.feeCategory.name,plan:i.studentFeeItem.studentFee.feePlan.name,amount:Number(i.amount),rteWaiver:Number(i.rteWaiver),concession:Number(i.concession),payable,paid,outstanding:Math.max(0,payable-paid),status:i.status};});
  const studentRows = studentTermBalances(allocations).filter(row => matchesStudentTermStatus(row, studentStatus as StudentTermStatus));
  const includedKeys = new Set(studentRows.map(row => row.key));
  const rows = allocations.filter(row => includedKeys.has(JSON.stringify([row.studentId, row.term])));
  const title=`Fee Term Summary${installmentName ? ` - ${installmentName}` : ""}${paymentStatus === "ALL" ? "" : ` - installment ${paymentStatus}`}${studentStatus === "ALL" ? "" : ` - student ${studentStatus}`}`;
  if (q.get("format") === "print") {
    await writeAuditLog(prisma, { actor: tenant, module: "FEES", action: "EXPORT", entityType: "FEE_TERM_REPORT", summary: "Opened private fee term report for printing." });
    const escape = (value: unknown) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    const amount = (value: number) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
    const body = studentRows.map(row => "<tr>" + [row.admissionNo,row.student,row.className,row.sectionName,row.term,amount(row.payable),amount(row.paid),amount(row.outstanding),row.status].map(value => "<td>" + escape(value) + "</td>").join("") + "</tr>").join("");
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:6px;text-align:left}thead{background:#eee}tr{break-inside:avoid}@media print{body{margin:0;font-size:10px}.screen{display:none}thead{display:table-header-group}}@page{size:A4 landscape;margin:12mm}</style></head><body><h1>${escape(school.name)}</h1><h2>${escape(title)}</h2><p>Academic year: ${escape(year.name)} · Current balances · ${studentRows.length} student-term rows</p><p class="screen">Use your browser Print command and select Save as PDF if needed.</p><table><thead><tr>${["Admission No","Student","Class","Section","Term","Payable","Paid","Outstanding","Status"].map(value=>"<th scope=\"col\">"+value+"</th>").join("")}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; frame-ancestors \'none\'" } });
  }
  const workbook=await createSchoolReportWorkbook({auditActor:tenant,schoolName:school.name,reportName:title,periodLabel:`Academic Year: ${year.name}`,sheetName:"Student Allocations",rows,columns:[
    {header:"S.No",key:"serial",width:8,value:(_r,i)=>i+1},{header:"Admission No",key:"admission",width:16,value:r=>r.admissionNo},{header:"Student Name",key:"student",width:30,value:r=>r.student},
    {header:"Class",key:"class",width:12,value:r=>r.className},{header:"Section",key:"section",width:10,value:r=>r.sectionName},{header:"Roll No",key:"roll",width:10,value:r=>r.rollNo},
    {header:"Term / Installment",key:"term",width:20,value:r=>r.term},{header:"Fee Category",key:"category",width:22,value:r=>r.category},{header:"Fee Plan",key:"plan",width:22,value:r=>r.plan},
    {header:"Due Date",key:"due",width:15,value:r=>r.dueDate,numFmt:"dd-mm-yyyy"},{header:"Amount",key:"amount",width:14,value:r=>r.amount,numFmt:"₹#,##0.00"},
    {header:"RTE Waiver",key:"rteWaiver",width:14,value:r=>r.rteWaiver,numFmt:"₹#,##0.00"},{header:"Concession",key:"concession",width:14,value:r=>r.concession,numFmt:"₹#,##0.00"},{header:"Payable",key:"payable",width:14,value:r=>r.payable,numFmt:"₹#,##0.00"},
    {header:"Paid",key:"paid",width:14,value:r=>r.paid,numFmt:"₹#,##0.00"},{header:"Outstanding",key:"outstanding",width:16,value:r=>r.outstanding,numFmt:"₹#,##0.00"},{header:"Status",key:"status",width:13,value:r=>r.status},
  ]});
  const summary=workbook.addWorksheet("Class Summary"); summary.addRow([school.name]);summary.mergeCells("A1:J1");summary.addRow([title]);summary.mergeCells("A2:J2");summary.addRow([`Academic Year: ${year.name}`]);summary.mergeCells("A3:J3");summary.addRow([]);
  summary.addRow(["Class","Section","Students","Installments","Gross Amount","RTE Waiver","Concession","Payable","Paid","Outstanding","Collection %"]);
  const groups=new Map<string,{className:string;sectionName:string;students:Set<string>;count:number;amount:number;rteWaiver:number;concession:number;payable:number;paid:number;outstanding:number}>();
  for(const r of rows){const k=`${r.className}::${r.sectionName}`;const g=groups.get(k)??{className:r.className,sectionName:r.sectionName,students:new Set<string>(),count:0,amount:0,rteWaiver:0,concession:0,payable:0,paid:0,outstanding:0};g.students.add(r.studentId);g.count++;g.amount+=r.amount;g.rteWaiver+=r.rteWaiver;g.concession+=r.concession;g.payable+=r.payable;g.paid+=r.paid;g.outstanding+=r.outstanding;groups.set(k,g);}
  for(const g of groups.values())summary.addRow([g.className,g.sectionName,g.students.size,g.count,g.amount,g.rteWaiver,g.concession,g.payable,g.paid,g.outstanding,g.payable?g.paid/g.payable:0]);
  summary.getRow(5).font={bold:true};summary.getRow(5).eachCell(c=>{c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF091540"}};c.font={bold:true,color:{argb:"FFFFFFFF"}};});
  for(let col=5;col<=10;col++)summary.getColumn(col).numFmt="₹#,##0.00";summary.getColumn(11).numFmt="0.00%";summary.columns=[{width:16},{width:12},{width:12},{width:14},{width:16},{width:16},{width:16},{width:16},{width:16},{width:16},{width:14}];summary.views=[{state:"frozen",ySplit:5}];
  const studentSheet = workbook.addWorksheet("Student Term Balances");
  studentSheet.addRow([title]);
  studentSheet.addRow([`Current balances · Academic Year: ${year.name}${paymentStatus !== "ALL" ? " · Filtered installments only" : ""}`]);
  studentSheet.addRow(["Admission No","Student Name","Class","Section","Term","Payable","Paid","Outstanding","Status"]);
  for (const row of studentRows) studentSheet.addRow([row.admissionNo,row.student,row.className,row.sectionName,row.term,row.payable,row.paid,row.outstanding,row.status]);
  studentSheet.getRow(3).font = { bold: true };
  studentSheet.columns = [{width:16},{width:30},{width:14},{width:12},{width:22},{width:16},{width:16},{width:16},{width:15}];
  for (let col = 6; col <= 8; col++) studentSheet.getColumn(col).numFmt = "₹#,##0.00";
  studentSheet.views = [{state:"frozen",ySplit:3}];
  const buffer=await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":`attachment; filename="${safeReportFilename(school.name)}-fee-term-summary-${safeReportFilename(year.name)}.xlsx"`,"Cache-Control":"no-store"}});

  });
}
