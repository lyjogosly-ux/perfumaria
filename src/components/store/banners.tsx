"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { publicImageUrl } from "@/lib/storage";

export type Banner = { id: string; title: string; subtitle: string | null; cta_label: string | null; cta_url: string | null; image_path: string | null; image_mobile_path: string | null };

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0);
  const b = banners[i];
  const desktop = publicImageUrl(b.image_path, "banners");
  const mobile = publicImageUrl(b.image_mobile_path, "banners") ?? desktop;
  return (
    <section className="relative bg-noir text-white" aria-roledescription="carrossel" aria-label="Destaques">
      <div className="relative h-[72vh] min-h-[460px] w-full">
        {desktop && <Image src={desktop} alt="" fill priority sizes="100vw" className="hidden object-cover md:block" />}
        {mobile && <Image src={mobile} alt="" fill priority sizes="100vw" className="object-cover md:hidden" />}
        <div className="absolute inset-0 bg-gradient-to-r from-noir/75 via-noir/30 to-transparent" />
        <div className="container-x relative flex h-full flex-col justify-end pb-16">
          <h1 className="max-w-3xl text-d-2 text-white">{b.title}</h1>
          {b.subtitle && <p className="mt-4 max-w-xl text-lg text-areia">{b.subtitle}</p>}
          {b.cta_url && <Link href={b.cta_url} className="btn-ouro mt-8 self-start">{b.cta_label ?? "Ver mais"}</Link>}
        </div>
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-6 right-6 flex gap-2">
          {banners.map((x, idx) => (
            <button key={x.id} onClick={() => setI(idx)} aria-label={`Banner ${idx + 1} de ${banners.length}`} aria-current={idx === i}
              className={`h-[3px] w-10 transition-colors ${idx === i ? "bg-ouro" : "bg-white/40 hover:bg-white/70"}`} />
          ))}
        </div>
      )}
    </section>
  );
}

export function ShowcaseBanners({ banners }: { banners: Banner[] }) {
  if (!banners.length) return null;
  return (
    <section className="container-x mt-24 grid gap-4 md:grid-cols-2">
      {banners.slice(0, 2).map((b) => {
        const url = publicImageUrl(b.image_path, "banners");
        const content = (
          <div className="relative aspect-[5/4] overflow-hidden bg-areia">
            {url && <Image src={url} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-noir/70 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-8 text-white">
              <h2 className="text-d-3">{b.title}</h2>
              {b.subtitle && <p className="mt-2 text-areia">{b.subtitle}</p>}
              {b.cta_label && <span className="mt-4 inline-block border-b border-ouro pb-0.5">{b.cta_label}</span>}
            </div>
          </div>
        );
        return b.cta_url ? <Link key={b.id} href={b.cta_url}>{content}</Link> : <div key={b.id}>{content}</div>;
      })}
    </section>
  );
}
