import { GoogleLoginComplete } from "@/features/auth/components/GoogleLoginComplete";

export default async function GoogleCompletePage({ params, searchParams }: { params: Promise<{ schoolSlug: string }>; searchParams: Promise<{ status?: string }> }) {
  const { schoolSlug } = await params;
  const { status } = await searchParams;
  return <GoogleLoginComplete schoolSlug={schoolSlug} status={status ?? "denied"} />;
}
