import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ schoolSlug: string }>;
};

export default async function FeesIndexPage({ params }: Props) {
  const { schoolSlug } = await params;
  redirect(`/${schoolSlug}/fees/dashboard`);
}
