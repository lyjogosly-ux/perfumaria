import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "../entrar/actions";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="container-x grid gap-10 py-12 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Minha conta" className="space-y-1">
        <p className="mb-4 font-display text-2xl">Minha conta</p>
        {[["/conta", "Meus dados"], ["/conta/pedidos", "Pedidos"], ["/conta/enderecos", "Endereços"], ["/favoritos", "Favoritos"]].map(([h, l]) => (
          <Link key={h} href={h} className="block py-1.5 hover:text-ouro-escuro">{l}</Link>
        ))}
        <form action={signOut}><button className="py-1.5 text-pedra hover:text-noir">Sair</button></form>
      </nav>
      <div>{children}</div>
    </div>
  );
}
