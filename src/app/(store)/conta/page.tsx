import { requireUser } from "@/lib/auth";
import { ProfileForm, DeletionForm } from "@/components/store/account-forms";

export const metadata = { title: "Minha conta" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("full_name, cpf, phone, marketing_consent").eq("id", user.id).single();
  const sp = await searchParams;
  return (
    <div className="max-w-2xl space-y-14">
      {sp.senha && <p className="border-l-2 border-noir bg-linho p-3 text-sm">Senha atualizada.</p>}
      <section>
        <h1 className="text-d-3">Meus dados</h1>
        <p className="mt-1 text-pedra">{user.email}</p>
        <ProfileForm profile={profile ?? { full_name: "", cpf: "", phone: "", marketing_consent: false }} />
      </section>
      <section>
        <h2 className="font-display text-2xl">Privacidade e seus dados</h2>
        <p className="mt-2 max-w-prose text-pedra">Pela LGPD você pode acessar, corrigir e pedir a exclusão dos seus dados. Pedidos já faturados ficam guardados pelo prazo exigido pela legislação fiscal.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo, não navegação */}
        <a href="/api/account/export" className="btn-linha mt-5" download>Baixar meus dados</a>
        <DeletionForm />
      </section>
    </div>
  );
}
