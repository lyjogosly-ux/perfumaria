/**
 * Gera CSV compatível com Excel pt-BR (separador ";" e BOM UTF-8).
 * Protege contra "CSV injection": células iniciadas por = + - @ são prefixadas com apóstrofo.
 */
export function toCSV(rows: Record<string, unknown>[], columns?: { key: string; label: string }[]): string {
  const cols = columns ?? Object.keys(rows[0] ?? {}).map((k) => ({ key: k, label: k }));
  const esc = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    let s = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[";\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [cols.map((c) => esc(c.label)).join(";")];
  for (const r of rows) lines.push(cols.map((c) => esc(r[c.key])).join(";"));
  return "﻿" + lines.join("\r\n");
}
