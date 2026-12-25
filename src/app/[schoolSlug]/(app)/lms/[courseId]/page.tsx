import { PageContainer } from "@/components/common/layout";
import { LmsCourseBuilder } from "@/features/lms";

export default async function LmsCourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return (
    <PageContainer>
      <LmsCourseBuilder courseId={courseId} />
    </PageContainer>
  );
}
