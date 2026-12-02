import Link from "next/link";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-display text-4xl">{title}</h1>{description && <p className="mt-1 max-w-2xl text-pedra">{description}</p>}</div>
      {action}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white p-6 ${className}`}>
      {title && <h2 className="mb-4 font-display text-xl">{title}</h2>}
      {children}
    </section>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-noir/10 text-pedra"><tr>{head.map((h, i) => <th key={i} className="whitespace-nowrap px-4 py-3 font-normal">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-noir/5">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-10 text-center text-pedra">Nada por aqui ainda.</p>}
    </div>
  );
}

export function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-top ${className}`}>{children}</td>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad"; children: React.ReactNode }) {
  const tones = { neutral: "bg-noir/5 text-noir", good: "bg-[#E3F0E5] text-[#1F5B2C]", warn: "bg-[#FBEFD5] text-[#7A4D00]", bad: "bg-[#F7E1DE] text-[#8A2416]" };
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
}

export function statusTone(s: string): "neutral" | "good" | "warn" | "bad" {
  if (["paid", "delivered", "shipped", "processing", "succeeded"].includes(s)) return "good";
  if (["pending_payment", "pending", "authorized", "partially_refunded"].includes(s)) return "warn";
  if (["canceled", "payment_failed", "failed", "refunded", "chargedback"].includes(s)) return "bad";
  return "neutral";
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center gap-3 text-sm" aria-label="Paginação">
      {page > 1 && <Link className="link" href={href(page - 1)}>Anterior</Link>}
      <span className="text-pedra">Página {page} de {pages}</span>
      {page < pages && <Link className="link" href={href(page + 1)}>Próxima</Link>}
    </nav>
  );
}
