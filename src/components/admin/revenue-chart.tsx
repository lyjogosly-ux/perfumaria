"use client";
import { useState } from "react";
import { formatBRL } from "@/lib/money";

/** Barras de faturamento diário (uma série, um eixo), com tooltip e tabela acessível. */
export function RevenueChart({ data }: { data: { day: string; revenue_cents: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 900, H = 240, L = 64, B = 28, T = 12;
  const max = Math.max(1, ...data.map((d) => d.revenue_cents));
  const nice = niceMax(max);
  const bw = (W - L) / Math.max(data.length, 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const fmtDay = (s: string) => new Date(s + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const every = Math.ceil(data.length / 10);
  const h = hover !== null ? data[hover] : null;

  if (!data.some((d) => d.revenue_cents > 0)) return <p className="py-10 text-center text-pedra">Sem vendas aprovadas no período.</p>;

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Faturamento diário no período" onMouseLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={L} x2={W} y1={y(nice * f)} y2={y(nice * f)} stroke="#000" strokeOpacity={f === 0 ? 0.25 : 0.08} />
              <text x={L - 8} y={y(nice * f) + 4} textAnchor="end" fontSize="11" fill="#6B6359">{formatBRL(nice * f).replace(",00", "")}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const bh = Math.max(0, H - B - y(d.revenue_cents));
            const x = L + i * bw + 1;
            const w = Math.max(1, bw - 2);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
                {bh > 0 && <path d={roundedTop(x, H - B - bh, w, bh, Math.min(4, w / 2))} fill="#A67C2E" opacity={hover === null || hover === i ? 1 : 0.45} />}
                {i % every === 0 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6B6359">{fmtDay(d.day)}</text>}
              </g>
            );
          })}
        </svg>
        {h && hover !== null && (
          <div className="pointer-events-none absolute top-0 rounded bg-noir px-3 py-2 text-xs text-white" style={{ left: `${((L + hover * bw + bw / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
            <p>{fmtDay(h.day)}</p><p className="preco">{formatBRL(h.revenue_cents)} — {h.orders} {h.orders === 1 ? "pedido" : "pedidos"}</p>
          </div>
        )}
      </div>
      <button className="link mt-2 text-sm" onClick={() => setTable(!table)}>{table ? "Ocultar tabela" : "Ver como tabela"}</button>
      {table && (
        <table className="mt-3 w-full text-sm"><thead className="text-pedra"><tr><th className="text-left font-normal">Dia</th><th className="text-right font-normal">Pedidos</th><th className="text-right font-normal">Faturamento</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.day}><td>{fmtDay(d.day)}</td><td className="preco text-right">{d.orders}</td><td className="preco text-right">{formatBRL(d.revenue_cents)}</td></tr>)}</tbody></table>
      )}
    </div>
  );
}

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((n) => n >= v) ?? v;
}
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}
