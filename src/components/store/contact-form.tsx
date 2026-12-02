"use client";
import { useState } from "react";

export function ContactForm() {
  const [status, setStatus] = useState<{ ok?: boolean; msg?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      const data = Object.fromEntries(new FormData(e.currentTarget));
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const body = await r.json().catch(() => ({}));
      setStatus(r.ok ? { ok: true, msg: "Mensagem enviada. Responderemos pelo e-mail informado." } : { msg: body.error ?? "Não foi possível enviar." });
      if (r.ok) e.currentTarget.reset();
      setBusy(false);
    }}>
      <label><span className="label">Nome</span><input name="name" className="field" required autoComplete="name" /></label>
      <label><span className="label">E-mail</span><input name="email" type="email" className="field" required autoComplete="email" /></label>
      <label><span className="label">Telefone (opcional)</span><input name="phone" className="field" autoComplete="tel" /></label>
      <label><span className="label">Assunto</span><input name="subject" className="field" required /></label>
      <label className="sm:col-span-2"><span className="label">Mensagem</span><textarea name="message" rows={6} className="field" required minLength={10} /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {status && <p role="status" className={`border-l-2 bg-linho p-3 text-sm sm:col-span-2 ${status.ok ? "border-noir" : "border-ouro"}`}>{status.msg}</p>}
      <div><button className="btn-noir" disabled={busy}>{busy ? "Enviando…" : "Enviar mensagem"}</button></div>
    </form>
  );
}
