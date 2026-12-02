import { NextResponse } from "next/server";
import { requireAdmin, AdminAuthError } from "@/lib/auth";
import { isValidCNPJ, onlyDigits } from "@/lib/br";

export const runtime = "nodejs";

/**
 * Consulta dados cadastrais públicos do CNPJ (Receita Federal via BrasilAPI) para
 * pré-preencher a tela de configurações. Nada é salvo sem revisão do administrador.
 */
export async function GET(req: Request) {
  try { await requireAdmin("owner", { api: true }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: e instanceof AdminAuthError ? e.status : 401 }); }
  const cnpj = onlyDigits(new URL(req.url).searchParams.get("cnpj"));
  if (!isValidCNPJ(cnpj)) return NextResponse.json({ error: "CNPJ inválido" }, { status: 400 });
  const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return NextResponse.json({ error: "Não foi possível consultar o CNPJ agora. Preencha manualmente conforme o cartão CNPJ." }, { status: 502 });
  const d = await res.json();
  const address = [d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(" ") +
    (d.numero ? `, ${d.numero}` : "") + (d.complemento ? ` - ${d.complemento}` : "") +
    (d.bairro ? `, ${d.bairro}` : "") + (d.municipio ? `, ${d.municipio}` : "") + (d.uf ? `/${d.uf}` : "") +
    (d.cep ? ` - CEP ${String(d.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : "");
  return NextResponse.json({
    legal_name: d.razao_social ?? null, trade_name: d.nome_fantasia || null, address: address.trim() || null,
    situacao: d.descricao_situacao_cadastral ?? null, cnae: d.cnae_fiscal_descricao ?? null, abertura: d.data_inicio_atividade ?? null,
  });
}
