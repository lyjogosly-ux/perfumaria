"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatBRL } from "@/lib/money";

export function PixPanel({ orderId, qrCode, qrCodeUrl, expiresAt, totalCents }: { orderId: string; qrCode: string; qrCodeUrl: string | null; expiresAt: string; totalCents: number }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(() => new Date(expiresAt).getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(expiresAt).getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  // Verifica o pagamento a cada 5s enquanto a página está aberta
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return;
      const r = await fetch(`/api/orders/${orderId}/status`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status && r.status !== "pending_payment") { clearInterval(t); router.refresh(); }
    }, 5000);
    return () => clearInterval(t);
  }, [orderId, router]);

  const mm = Math.max(0, Math.floor(left / 60000));
  const ss = Math.max(0, Math.floor((left % 60000) / 1000));

  return (
    <section className="grid gap-8 border border-noir/15 p-6 sm:grid-cols-[220px_1fr] sm:p-8" aria-labelledby="pix-titulo">
      <div className="mx-auto grid aspect-square w-[220px] place-items-center bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qrCodeUrl ? <img src={qrCodeUrl} alt="QR Code Pix" width={220} height={220} /> : <p className="text-center text-sm text-pedra">Use o código copia e cola</p>}
      </div>
      <div>
        <h2 id="pix-titulo" className="font-display text-2xl">Pague {formatBRL(totalCents)} com Pix</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-pedra">
          <li>Abra o app do seu banco e escolha pagar com Pix.</li>
          <li>Escaneie o QR Code ou cole o código abaixo.</li>
          <li>Confirme o pagamento. Esta página atualiza sozinha.</li>
        </ol>
        <div className="mt-5 flex gap-2">
          <input readOnly value={qrCode} className="field truncate text-xs" aria-label="Código Pix copia e cola" onFocus={(e) => e.target.select()} />
          <button type="button" className="btn-noir shrink-0 px-5" onClick={async () => { await navigator.clipboard.writeText(qrCode); setCopied(true); setTimeout(() => setCopied(false), 2500); }}>
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <p className="preco mt-4 text-sm" aria-live="polite">{left > 0 ? `Expira em ${mm}:${String(ss).padStart(2, "0")}` : "Código expirado. Atualize a página para gerar outro."}</p>
      </div>
    </section>
  );
}
