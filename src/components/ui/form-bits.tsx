"use client";
import { useFormStatus } from "react-dom";

export function Submit({ children, pending, className = "btn-noir w-full" }: { children: React.ReactNode; pending?: string; className?: string }) {
  const { pending: p } = useFormStatus();
  return <button className={className} disabled={p}>{p ? pending ?? "Enviando…" : children}</button>;
}

export function FormMessage({ state }: { state: { error?: string; ok?: string } | null }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="border-l-2 border-ouro bg-linho p-3 text-sm">{state.error}</p>;
  if (state.ok) return <p role="status" className="border-l-2 border-noir bg-linho p-3 text-sm">{state.ok}</p>;
  return null;
}
