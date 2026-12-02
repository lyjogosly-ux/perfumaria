import { AuthShell } from "@/components/ui/auth-shell";
import { SignInForm } from "@/components/store/sign-in-form";

export const metadata = { title: "Entrar" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const sp = await searchParams;
  return <AuthShell title="Entrar"><SignInForm next={sp.next ?? "/conta"} linkError={!!sp.erro} /></AuthShell>;
}
