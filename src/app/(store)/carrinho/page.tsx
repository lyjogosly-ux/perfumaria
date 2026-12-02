import { CartView } from "@/components/store/cart-view";
export const metadata = { title: "Sacola" };
export default function CartPage() {
  return <div className="container-x py-12"><h1 className="text-d-2">Sacola</h1><CartView /></div>;
}
