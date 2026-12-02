"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

/** Cadastro (primeiro acesso) ou verificação do código TOTP. Obrigatório para todo administrador. */
export function MfaFlow({ factorId: existing }: { factorId: string | null }) {
  const supabase = createClient();
  const router = useRouter();
  const [factorId, setFactorId] = useState(existing);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (existing) return;
    (async () => {
      // remove fatores não verificados de tentativas anteriores
      const { data } = await supabase.auth.mfa.listFactors();
      for (const f of data?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data: enrolled, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Painel ${new Date().toISOString().slice(0, 10)}` });
      if (error) return setError("Não foi possível iniciar o cadastro do autenticador. Verifique se o MFA está habilitado no Supabase.");
      setFactorId(enrolled.id);
      setQr(enrolled.totp.qr_code);
      setSecret(enrolled.totp.secret);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true); setError(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\D/g, "") });
    setBusy(false);
    if (error) return setError("Código inválido ou expirado. Confira o horário do celular e tente de novo.");
    router.replace("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={verify} className="mt-6 space-y-5">
      {!existing && (
        <div className="space-y-3 text-sm">
          <p>Primeiro acesso: escaneie o QR Code com um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password, Authy).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr ? <img src={qr} alt="QR Code para o autenticador" className="mx-auto h-48 w-48" /> : <p className="text-pedra">Gerando QR Code…</p>}
          {secret && <p className="break-all text-xs text-pedra">Ou digite a chave: <code>{secret}</code></p>}
        </div>
      )}
      {existing && <p className="text-sm text-pedra">Digite o código de 6 dígitos do seu aplicativo autenticador.</p>}
      <label className="block"><span className="label">Código</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="field text-center font-display text-2xl tracking-[0.4em]" autoFocus />
      </label>
      {error && <p role="alert" className="border-l-2 border-ouro bg-linho p-3 text-sm">{error}</p>}
      <button className="btn-noir w-full" disabled={busy || code.replace(/\D/g, "").length !== 6}>{busy ? "Verificando…" : "Verificar"}</button>
    </form>
  );
}
