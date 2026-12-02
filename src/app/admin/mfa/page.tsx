import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MfaFlow } from "@/components/admin/mfa";

export const metadata = { title: "Verificação em duas etapas" };

export default async function MfaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/entrar");
  const { data: admin } = await supabase.from("admin_users").select("active").eq("user_id", user.id).maybeSingle();
  if (!admin?.active) redirect("/admin/entrar?erro=sem-acesso");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal2") redirect("/admin");
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp?.find((f) => f.status === "verified");
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-md bg-white p-8 shadow-[0_20px_50px_-30px_rgba(0,0,0,.4)]">
        <h1 className="font-display text-3xl">Verificação em duas etapas</h1>
        <MfaFlow factorId={verified?.id ?? null} />
      </div>
    </div>
  );
}
