import { requireAdmin } from "@/lib/auth";
import { getStoneConfig } from "@/lib/env";
import { PageHeader, Card, Badge } from "@/components/admin/ui";
import { SettingsForm, CnpjLookup } from "@/components/admin/settings-forms";

export const metadata = { title: "Empresa e pagamentos" };

export default async function SettingsPage() {
  const { supabase } = await requireAdmin("owner");
  const { data } = await supabase.from("settings").select("key, value").in("key", ["company", "store", "whatsapp", "payments"]);
  const v = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, Record<string, unknown>>;
  const stone = getStoneConfig();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  return (
    <>
      <PageHeader title="Empresa e pagamentos" />
      <div className="grid gap-6 2xl:grid-cols-2">
        <Card title="Dados da empresa">
          <p className="mb-4 text-sm text-pedra">Aparecem no rodapé, nas páginas institucionais e no contato. Use “Consultar CNPJ” para preencher com os dados públicos da Receita Federal e revise antes de salvar.</p>
          <CnpjLookup cnpj={String(v.company?.cnpj ?? "62.381.796/0001-27")} />
          <SettingsForm k="company" values={v.company} fields={[
            ["cnpj", "CNPJ"], ["legal_name", "Razão social"], ["trade_name", "Nome fantasia"], ["address", "Endereço completo", "wide"],
            ["email", "E-mail de atendimento"], ["phone", "Telefone"], ["business_hours", "Horário de atendimento"],
          ]} />
        </Card>
        <div className="space-y-6">
          <Card title="Loja"><SettingsForm k="store" values={v.store} fields={[["name", "Nome da loja"], ["tagline", "Frase do rodapé", "wide"], ["instagram", "Instagram (@)"]]} /></Card>
          <Card title="WhatsApp">
            <SettingsForm k="whatsapp" values={v.whatsapp} fields={[["number", "Número com DDI e DDD (ex.: 5511999990000)"], ["default_message", "Mensagem inicial", "wide"]]} />
          </Card>
        </div>
        <Card title="Regras de pagamento">
          <SettingsForm k="payments" values={{ ...v.payments, min_installment_cents: Number(v.payments?.min_installment_cents ?? 0) / 100 }} fields={[
            ["pix_enabled", "Aceitar Pix", "check"], ["card_enabled", "Aceitar cartão de crédito", "check"],
            ["pix_discount_percent", "Desconto no Pix (%)"], ["pix_expires_minutes", "Validade do QR Pix (minutos)"],
            ["max_installments", "Máximo de parcelas sem juros"], ["min_installment_cents", "Parcela mínima (R$)"],
            ["statement_descriptor", "Nome na fatura do cartão (até 13 caracteres)"],
          ]} />
        </Card>
        <Card title="Integração Stone">
          <dl className="grid grid-cols-[180px_1fr] gap-y-2 text-sm">
            <dt className="text-pedra">Situação</dt><dd>{stone ? <Badge tone="good">configurada</Badge> : <Badge tone="warn">não configurada</Badge>}</dd>
            <dt className="text-pedra">Produto/API</dt><dd>{stone?.product ?? "defina STONE_API_PRODUCT após confirmar com a Stone"}</dd>
            <dt className="text-pedra">Ambiente</dt><dd>{stone ? (stone.env === "production" ? "Produção" : "Testes (sandbox)") : "—"}</dd>
            <dt className="text-pedra">Chave pública</dt><dd>{stone?.publicKey ? `${stone.publicKey.slice(0, 10)}…` : "ausente"}</dd>
            <dt className="text-pedra">Webhook</dt><dd><code className="break-all">{site}/api/webhooks/stone</code><br />{stone?.webhookUser && stone.webhookPassword ? "autenticação configurada" : <span className="text-[#8A2416]">defina STONE_WEBHOOK_USER e STONE_WEBHOOK_PASSWORD</span>}</dd>
          </dl>
          <p className="mt-4 text-sm text-pedra">Chaves secretas ficam somente nas variáveis de ambiente da Vercel e nunca são exibidas aqui. Veja o passo a passo em docs/STONE.md.</p>
        </Card>
      </div>
    </>
  );
}
