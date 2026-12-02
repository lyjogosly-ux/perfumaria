type Name = "perfume" | "drop" | "case" | "charger" | "headphones" | "speaker" | "battery" | "gift";

export function CategoryIcon({ name }: { name: Name }) {
  const p = { width: 34, height: 34, viewBox: "0 0 32 32", fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "perfume": return <svg {...p}><rect x="13" y="4" width="6" height="4" /><rect x="11.5" y="8" width="9" height="3" /><rect x="7" y="11" width="18" height="17" rx="3" /><path d="M11 18h10" /></svg>;
    case "drop": return <svg {...p}><path d="M16 4c3 5 8 9 8 15a8 8 0 0 1-16 0c0-6 5-10 8-15z" /><path d="M12 19a4 4 0 0 0 4 4" /></svg>;
    case "case": return <svg {...p}><rect x="9" y="3" width="14" height="26" rx="3.5" /><rect x="11.5" y="6" width="5" height="5" rx="1.5" /></svg>;
    case "charger": return <svg {...p}><rect x="9" y="9" width="14" height="13" rx="2.5" /><path d="M13 9V4M19 9V4M16 22v6" /></svg>;
    case "headphones": return <svg {...p}><path d="M6 19v-3a10 10 0 0 1 20 0v3" /><rect x="5" y="18" width="5" height="9" rx="2" /><rect x="22" y="18" width="5" height="9" rx="2" /></svg>;
    case "speaker": return <svg {...p}><rect x="8" y="4" width="16" height="24" rx="3" /><circle cx="16" cy="19" r="4.5" /><circle cx="16" cy="9.5" r="1.5" /></svg>;
    case "battery": return <svg {...p}><rect x="9" y="5" width="14" height="23" rx="3" /><path d="M14 3h4M17 11l-3 5h4l-3 5" /></svg>;
    default: return <svg {...p}><rect x="5" y="12" width="22" height="16" rx="1.5" /><path d="M4 8h24v4H4zM16 8v20M16 8c-2-4-7-5-7-2s5 2 7 2c2 0 7 1 7-2s-5-2-7 2" /></svg>;
  }
}
