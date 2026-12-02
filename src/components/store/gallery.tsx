"use client";
import { useState } from "react";
import { ProductImage } from "./bottle";

export function Gallery({ images, name }: { images: { path: string; alt: string | null }[]; name: string }) {
  const [i, setI] = useState(0);
  const current = images[i];
  return (
    <div className="grid gap-3 md:grid-cols-[80px_1fr]">
      {images.length > 1 && (
        <ul className="order-2 flex gap-3 overflow-x-auto md:order-1 md:flex-col">
          {images.map((img, idx) => (
            <li key={img.path}>
              <button onClick={() => setI(idx)} aria-label={`Foto ${idx + 1}`} aria-current={idx === i}
                className={`relative block aspect-square w-20 overflow-hidden border ${idx === i ? "border-ouro" : "border-transparent"}`}>
                <ProductImage path={img.path} alt="" name={name} sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={`relative order-1 aspect-[4/5] overflow-hidden bg-linho md:order-2 ${images.length > 1 ? "" : "md:col-span-2"}`}>
        <ProductImage path={current?.path ?? null} alt={current?.alt ?? name} name={name} priority sizes="(max-width: 1024px) 100vw, 55vw" />
      </div>
    </div>
  );
}
