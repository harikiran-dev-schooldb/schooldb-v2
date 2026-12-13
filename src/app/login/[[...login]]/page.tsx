import { UniversalGoogleLogin } from "@/features/auth/components/UniversalGoogleLogin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <UniversalGoogleLogin status={status ?? ""} />;
}
