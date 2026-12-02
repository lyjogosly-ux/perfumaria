import { AdminSignInForm } from "@/components/admin/sign-in";
export const metadata = { title: "Entrar no painel" };
export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-sm bg-white p-8 shadow-[0_20px_50px_-30px_rgba(0,0,0,.4)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/prime-logo.svg" alt="PRIME Perfumaria e Importados" className="mb-6 h-12 w-auto" />
        <h1 className="font-display text-3xl">Painel administrativo</h1>
        <p className="mt-2 text-sm text-pedra">Acesso restrito. Login com senha e código do aplicativo autenticador.</p>
        <AdminSignInForm initialError={sp.erro === "sem-acesso" ? "Esta conta não tem acesso ao painel." : null} />
      </div>
    </div>
  );
}
