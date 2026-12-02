"use client";
import Image from "next/image";
import { useActionState } from "react";
import { uploadImages, updateImage } from "@/app/admin/(painel)/produtos/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";
import { publicImageUrl } from "@/lib/storage";

export function ProductImages({ productId, images, readOnly }: { productId: string; images: { id: string; path: string; alt: string | null }[]; readOnly?: boolean }) {
  const [state, action] = useActionState(uploadImages, null);
  return (
    <section className="h-fit bg-white p-6">
      <h2 className="font-display text-xl">Fotos</h2>
      <p className="mt-1 text-sm text-pedra">A primeira foto é a capa. Use imagens verticais (4:5), com pelo menos 1200 px de altura, JPG/PNG/WebP até 5 MB.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {images.map((img, i) => (
          <li key={img.id} className="space-y-2">
            <div className="relative aspect-[4/5] bg-linho"><Image src={publicImageUrl(img.path)!} alt={img.alt ?? ""} fill sizes="200px" className="object-cover" />{i === 0 && <span className="absolute left-2 top-2 bg-noir px-2 py-0.5 text-xs text-white">capa</span>}</div>
            {!readOnly && (
              <>
                <form action={updateImage} className="flex gap-1">
                  <input type="hidden" name="id" value={img.id} /><input type="hidden" name="product_id" value={productId} /><input type="hidden" name="action" value="alt" />
                  <input name="alt" defaultValue={img.alt ?? ""} placeholder="Texto alternativo" className="field px-2 py-1 text-xs" />
                  <button className="text-xs underline">ok</button>
                </form>
                <div className="flex gap-3 text-xs">
                  {i > 0 && <form action={updateImage}><input type="hidden" name="id" value={img.id} /><input type="hidden" name="product_id" value={productId} /><input type="hidden" name="action" value="first" /><button className="underline">Tornar capa</button></form>}
                  <form action={updateImage}><input type="hidden" name="id" value={img.id} /><input type="hidden" name="product_id" value={productId} /><input type="hidden" name="action" value="delete" /><button className="text-[#8A2416] underline">Excluir</button></form>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <form action={action} className="mt-5 space-y-3 border-t border-noir/10 pt-4">
          <input type="hidden" name="product_id" value={productId} />
          <input type="file" name="files" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="block w-full text-sm" />
          <input name="alt" placeholder="Descrição das fotos (acessibilidade)" className="field text-sm" />
          <FormMessage state={state} />
          <Submit pending="Enviando…" className="btn-noir w-full">Enviar fotos</Submit>
        </form>
      )}
    </section>
  );
}
