import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card } from "@/components/admin/ui";

export const metadata = { title: "Relatórios" };

const REPORTS = [
  ["pedidos", "Pedidos", "Um pedido por linha com valores, cupom, pagamento e status."],
  ["itens", "Itens vendidos", "Uma linha por produto vendido, para análise de mix."],
  ["pagamentos", "Pagamentos", "Transações Stone, recusas e estornos — útil para conciliação."],
  ["clientes", "Clientes", "Cadastros e consentimento de marketing."],
  ["estoque", "Estoque", "Posição atual por SKU (ignora o período)."],
];

export default async function Reports() {
  await requireAdmin("manager");
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";
  return (
    <>
      <PageHeader title="Relatórios" description="Arquivos CSV (separador ponto e vírgula) que abrem direto no Excel ou Google Planilhas." />
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map(([tipo, title, desc]) => (
          <Card key={tipo} title={title}>
            <p className="text-sm text-pedra">{desc}</p>
            <form action="/api/admin/export" method="get" className="mt-4 flex flex-wrap items-end gap-2">
              <input type="hidden" name="tipo" value={tipo} />
              <label><span className="label">De</span><input type="date" name="de" defaultValue={monthStart} className="field" /></label>
              <label><span className="label">Até</span><input type="date" name="ate" defaultValue={today} className="field" /></label>
              <button className="btn-noir">Baixar CSV</button>
            </form>
          </Card>
        ))}
      </div>
    </>
  );
}
