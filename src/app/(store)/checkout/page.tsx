import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicSettings, whatsappLink } from "@/lib/settings";
import { paymentsEnabled } from "@/lib/payments/service";
import { CheckoutForm } from "@/components/store/checkout-form";

export const metadata = { title: "Finalizar compra", robots: { index: false } };

export default async function CheckoutPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/checkout");
  const [{ data: profile }, { data: addresses }, settings] = await Promise.all([
    supabase.from("profiles").select("full_name, cpf, phone").eq("id", user.id).single(),
    supabase.from("addresses").select("*").order("is_default", { ascending: false }),
    getPublicSettings(),
  ]);
  return (
    <div className="container-x py-12">
      <h1 className="text-d-2">Finalizar compra</h1>
      <CheckoutForm
        email={user.email ?? ""} emailConfirmed={!!user.email_confirmed_at}
        profile={profile ?? { full_name: null, cpf: null, phone: null }} addresses={addresses ?? []}
        paymentsReady={paymentsEnabled()} publicKey={process.env.NEXT_PUBLIC_STONE_PUBLIC_KEY ?? ""}
        tokenizeUrl={process.env.NEXT_PUBLIC_STONE_TOKENIZE_URL ?? "https://api.pagar.me/core/v5/tokens"}
        whatsapp={whatsappLink(settings.whatsapp, "Olá! Quero concluir uma compra no site.")}
      />
    </div>
  );
}
