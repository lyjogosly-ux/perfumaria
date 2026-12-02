import Link from "next/link";
import { requireAdmin, canRole, type AdminRole } from "@/lib/auth";
import { adminSignOut } from "../entrar/actions";
import { getPublicSettings } from "@/lib/settings";
import { paymentsEnabled } from "@/lib/payments/service";
import { getStoneConfig } from "@/lib/env";

const NAV: { href: string; label: string; min: AdminRole; group: string }[] = [
  { href: "/admin", label: "Visão geral", min: "viewer", group: "Vendas" },
  { href: "/admin/pedidos", label: "Pedidos", min: "viewer", group: "Vendas" },
  { href: "/admin/pagamentos", label: "Pagamentos", min: "viewer", group: "Vendas" },
  { href: "/admin/clientes", label: "Clientes", min: "viewer", group: "Vendas" },
  { href: "/admin/relatorios", label: "Relatórios", min: "manager", group: "Vendas" },
  { href: "/admin/produtos", label: "Produtos", min: "viewer", group: "Catálogo" },
  { href: "/admin/estoque", label: "Estoque", min: "viewer", group: "Catálogo" },
  { href: "/admin/marcas", label: "Marcas e categorias", min: "manager", group: "Catálogo" },
  { href: "/admin/modelos", label: "Modelos de celular", min: "manager", group: "Catálogo" },
  { href: "/admin/cupons", label: "Cupons", min: "manager", group: "Marketing" },
  { href: "/admin/banners", label: "Banners", min: "operator", group: "Marketing" },
  { href: "/admin/conteudo", label: "Páginas institucionais", min: "owner", group: "Marketing" },
  { href: "/admin/frete", label: "Frete", min: "manager", group: "Configurações" },
  { href: "/admin/configuracoes", label: "Empresa, contato e pagamentos", min: "owner", group: "Configurações" },
  { href: "/admin/usuarios", label: "Usuários do painel", min: "owner", group: "Configurações" },
  { href: "/admin/mensagens", label: "Mensagens e LGPD", min: "operator", group: "Configurações" },
  { href: "/admin/auditoria", label: "Auditoria", min: "manager", group: "Configurações" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin("viewer");
  const s = await getPublicSettings();
  const stone = getStoneConfig();
  const groups = [...new Set(NAV.map((n) => n.group))];
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[250px_1fr]">
      <aside className="bg-noir text-areia lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-5 lg:block">
          <Link href="/admin" aria-label={s.store.name}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/brand/prime-logo-negativo.svg" alt={s.store.name} className="h-10 w-auto" /></Link>
          <p className="text-xs text-areia/60 lg:mt-1">{user.email} — {ROLE_LABEL[role]}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 text-sm lg:block lg:space-y-5 lg:px-4" aria-label="Painel">
          {groups.map((g) => (
            <div key={g} className="flex gap-1 lg:block">
              <p className="hidden px-2 pb-1 text-xs text-ouro-claro lg:block">{g}</p>
              {NAV.filter((n) => n.group === g && canRole(role, n.min)).map((n) => (
                <Link key={n.href} href={n.href} className="block whitespace-nowrap rounded px-2 py-1.5 hover:bg-white/10 hover:text-white">{n.label}</Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="hidden space-y-2 px-6 py-6 text-xs lg:block">
          <p>Pagamentos: {paymentsEnabled() ? <span className="text-ouro-claro">Stone {stone?.env === "production" ? "produção" : "sandbox"}</span> : <span className="text-white">não configurados</span>}</p>
          <Link href="/" target="_blank" className="block hover:text-white">Abrir a loja</Link>
          <form action={adminSignOut}><button className="hover:text-white">Sair</button></form>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10">
        {stone?.env === "sandbox" && <p className="mb-6 border-l-2 border-ouro bg-white px-4 py-2 text-sm">Ambiente de testes da Stone ativo: pagamentos não são reais.</p>}
        {children}
      </main>
    </div>
  );
}

const ROLE_LABEL: Record<AdminRole, string> = { owner: "Proprietário", manager: "Gerente", operator: "Operador", viewer: "Consulta" };
