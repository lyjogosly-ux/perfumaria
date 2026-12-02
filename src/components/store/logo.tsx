/* eslint-disable @next/next/no-img-element */
export function Logo({ variant = "claro", className = "h-11 w-auto" }: { variant?: "claro" | "negativo"; className?: string }) {
  return (
    <img
      src={variant === "negativo" ? "/brand/prime-logo-negativo.svg" : "/brand/prime-logo.svg"}
      alt="PRIME Perfumaria e Importados" className={className} width={356} height={140}
    />
  );
}
