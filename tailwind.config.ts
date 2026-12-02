import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        noir: "#000000",
        ouro: { DEFAULT: "#A8834A", claro: "#CDB07A", escuro: "#7A5E30" },
        areia: "#E9DFCE",
        linho: "#F7F2EA",
        pedra: "#6B6359",
      },
      fontFamily: {
        display: ["var(--font-display)", "Didot", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Futura", "system-ui", "sans-serif"],
      },
      fontSize: {
        // escala modular 1.333 (quarta perfeita)
        "d-1": ["clamp(3rem, 8vw, 7.5rem)", { lineHeight: "0.95", letterSpacing: "-0.02em" }],
        "d-2": ["clamp(2.25rem, 5vw, 4.2rem)", { lineHeight: "1.02", letterSpacing: "-0.015em" }],
        "d-3": ["clamp(1.75rem, 3vw, 2.37rem)", { lineHeight: "1.1" }],
      },
      maxWidth: { prose: "68ch" },
      transitionTimingFunction: { perfume: "cubic-bezier(.22,.61,.36,1)" },
      keyframes: {
        evapora: {
          "0%": { opacity: "0", transform: "translateY(14px)", filter: "blur(6px)" },
          "100%": { opacity: "1", transform: "none", filter: "blur(0)" },
        },
      },
      animation: { evapora: "evapora 1.1s cubic-bezier(.22,.61,.36,1) both" },
    },
  },
  plugins: [],
} satisfies Config;
