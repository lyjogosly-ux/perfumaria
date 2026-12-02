import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-[70vh] place-items-center px-5 text-center">
      <div>
        <h1 className="font-display text-d-2">Página não encontrada</h1>
        <p className="mt-3 text-pedra">O endereço pode ter mudado ou o produto não está mais disponível.</p>
        <Link href="/perfumes" className="btn-noir mt-8">Ver perfumes</Link>
      </div>
    </div>
  );
}
