import { HomeworkDetails } from "@/features/homework/components/HomeworkDetails";

type Props = {
  params: Promise<{
    schoolSlug: string;
    id: string;
  }>;
};

export default async function HomeworkDetailsPage({ params }: Props) {
  const { id, schoolSlug } = await params;

  return (
    <div className="min-w-0">
      <HomeworkDetails homeworkId={id} schoolSlug={schoolSlug} />
    </div>
  );
}
