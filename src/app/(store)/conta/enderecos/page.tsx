import { requireUser } from "@/lib/auth";
import { AddressForm } from "@/components/store/account-forms";
import { deleteAddress } from "../actions";
import { formatCEP } from "@/lib/br";

export const metadata = { title: "Endereços" };

export default async function AddressesPage() {
  const { supabase } = await requireUser("/conta/enderecos");
  const { data: addresses } = await supabase.from("addresses").select("*").order("is_default", { ascending: false });
  return (
    <div className="max-w-3xl">
      <h1 className="text-d-3">Endereços</h1>
      <ul className="mt-8 space-y-3">
        {(addresses ?? []).map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-4 border border-noir/15 p-5">
            <div>
              <p>{a.label}{a.is_default && <span className="ml-2 text-sm text-ouro-escuro">principal</span>}</p>
              <p className="text-sm text-pedra">{a.recipient} — {a.street}, {a.number}{a.complement ? `, ${a.complement}` : ""}, {a.district}, {a.city}/{a.state} — CEP {formatCEP(a.cep)}</p>
            </div>
            <form action={deleteAddress}><input type="hidden" name="id" value={a.id} /><button className="text-sm text-pedra underline underline-offset-4">Remover</button></form>
          </li>
        ))}
      </ul>
      <h2 className="mb-5 mt-12 font-display text-2xl">Novo endereço</h2>
      <AddressForm />
    </div>
  );
}
