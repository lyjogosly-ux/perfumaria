import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card, Table, Td, Badge } from "@/components/admin/ui";

export const metadata = { title: "Mensagens e LGPD" };

async function markHandled(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin("operator");
  await supabase.from("contact_messages").update({ handled: true }).eq("id", String(fd.get("id")));
  revalidatePath("/admin/mensagens");
}
async function resolvePrivacy(fd: FormData) {
  "use server";
  const { supabase } = await requireAdmin("manager");
  await supabase.from("privacy_requests").update({ status: String(fd.get("status")) === "rejected" ? "rejected" : "done", resolved_at: new Date().toISOString() }).eq("id", String(fd.get("id")));
  revalidatePath("/admin/mensagens");
}

export default async function MessagesPage() {
  const { supabase } = await requireAdmin("operator");
  const [{ data: msgs }, { data: priv }] = await Promise.all([
    supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("privacy_requests").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  return (
    <>
      <PageHeader title="Mensagens e LGPD" />
      <Card title="Solicitações de titulares (LGPD)">
        <p className="mb-3 text-sm text-pedra">Prazo de resposta recomendado: 15 dias. Para excluir uma conta, remova o usuário em Supabase → Authentication; pedidos ficam guardados (dados fiscais) com o vínculo removido.</p>
        <Table head={["Data", "E-mail", "Tipo", "Detalhes", "Situação", ""]} empty={!priv?.length}>
          {(priv ?? []).map((p) => (
            <tr key={p.id}><Td className="preco">{dt(p.created_at)}</Td><Td>{p.email}</Td><Td>{p.type}</Td><Td className="text-pedra">{p.details}</Td>
              <Td><Badge tone={p.status === "open" ? "warn" : "neutral"}>{p.status === "open" ? "aberta" : p.status === "done" ? "atendida" : "recusada"}</Badge></Td>
              <Td>{p.status === "open" && <form action={resolvePrivacy} className="flex gap-2 text-sm"><input type="hidden" name="id" value={p.id} /><button name="status" value="done" className="underline">Atendida</button><button name="status" value="rejected" className="underline">Recusar</button></form>}</Td></tr>
          ))}
        </Table>
      </Card>
      <Card title="Mensagens do formulário de contato" className="mt-6">
        <ul className="divide-y divide-noir/10">
          {(msgs ?? []).map((m) => (
            <li key={m.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><p><b className="font-normal">{m.subject}</b> — {m.name} &lt;{m.email}&gt; {m.phone}</p><span className="preco text-sm text-pedra">{dt(m.created_at)}</span></div>
              <p className="mt-1 whitespace-pre-line text-sm">{m.message}</p>
              {!m.handled ? <form action={markHandled}><input type="hidden" name="id" value={m.id} /><button className="mt-2 text-sm underline">Marcar como respondida</button></form> : <Badge>respondida</Badge>}
            </li>
          ))}
          {!msgs?.length && <p className="py-6 text-center text-pedra">Nenhuma mensagem.</p>}
        </ul>
      </Card>
    </>
  );
}
