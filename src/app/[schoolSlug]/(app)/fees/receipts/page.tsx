import { permanentRedirect } from "next/navigation";

type Props = {
  params: Promise<{
    schoolSlug: string;
  }>;
};

export default async function ReceiptsPage({ params }: Props) {
  const { schoolSlug } = await params;

  permanentRedirect(`/${schoolSlug}/fees/payments`);
}
