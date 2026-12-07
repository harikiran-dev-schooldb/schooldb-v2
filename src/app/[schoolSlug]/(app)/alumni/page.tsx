import { AlumniHub } from "@/features/alumni/AlumniHub";

export default async function AlumniPage({ searchParams }: { searchParams: Promise<{ studentId?: string }> }) {
  const { studentId } = await searchParams;
  const initialStudentId = typeof studentId === "string" && studentId.length <= 100 ? studentId : "";
  return <AlumniHub key={initialStudentId} initialStudentId={initialStudentId} />;
}
