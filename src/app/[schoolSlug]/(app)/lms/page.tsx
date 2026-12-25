"use client";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { LmsCatalog } from "@/features/lms";

export default function LmsPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Courses & LMS"
        description="Build class courses, organize chapters and study lessons, and track student completion."
      />
      <LmsCatalog />
    </PageContainer>
  );
}
