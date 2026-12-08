import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { PageContainer } from "../components/Layout";
import { useCart } from "../context/CartContext";

export function CartPage() {
  const { items, subtotal, remove, setQuantity } = useCart();
  if (!items.length) return <PageContainer>
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-mint text-forest"><ShoppingBag size={25} /></div>
      <h1 className="mt-6 text-3xl font-semibold">Your bag is taking a breather</h1>
      <p className="mt-3 text-sm text-ink/55">Find something lovely and it will be waiting here.</p>
      <Link to="/" className="primary-button mx-auto mt-7">Browse the good stuff</Link>
    </div>
  </PageContainer>;

  return <PageContainer>
    <p className="eyebrow">YOUR PICKS</p><h1 className="section-title">Your shopping bag</h1>
    <div className="mt-9 grid gap-10 lg:grid-cols-[1fr_340px]">
      <div className="divide-y divide-ink/10">
        {items.map(line => <div key={line.product.id} className="flex gap-4 py-5 first:pt-0">
          <Link to={`/products/${line.product.id}`} className="product-image product-tone-0 h-28 w-28 shrink-0 overflow-hidden rounded-xl">
            {line.product.imageUrl ? <img src={line.product.imageUrl} alt={line.product.name} className="h-full w-full object-cover" /> : <span className="product-placeholder">{line.product.category.name}</span>}
          </Link>
          <div className="flex flex-1 items-start justify-between gap-3">
            <div><p className="text-xs uppercase tracking-wider text-forest">{line.product.category.name}</p><Link to={`/products/${line.product.id}`} className="mt-1 block font-semibold">{line.product.name}</Link><p className="mt-1 text-sm text-ink/55">${Number(line.product.price).toFixed(2)}</p>
              <div className="mt-3 inline-flex items-center rounded-full border border-ink/10"><button className="p-2" aria-label={`Decrease ${line.product.name} quantity`} onClick={() => setQuantity(line.product.id, line.quantity - 1)}><Minus size={13} /></button><span className="w-6 text-center text-xs">{line.quantity}</span><button className="p-2" aria-label={`Increase ${line.product.name} quantity`} onClick={() => setQuantity(line.product.id, line.quantity + 1)}><Plus size={13} /></button></div>
            </div>
            <button className="text-ink/40 hover:text-red-600" aria-label={`Remove ${line.product.name}`} onClick={() => remove(line.product.id)}><Trash2 size={17} /></button>
          </div>
        </div>)}
        <Link to="/" className="inline-flex items-center gap-2 pt-5 text-sm font-semibold text-forest"><ArrowLeft size={15} /> Keep browsing</Link>
      </div>
      <aside className="h-fit rounded-2xl bg-white p-6">
        <h2 className="text-lg font-semibold">A little summary</h2>
        <div className="mt-5 flex justify-between text-sm text-ink/60"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
        <div className="mt-3 flex justify-between text-sm text-ink/60"><span>Shipping</span><span>Calculated at checkout</span></div>
        <div className="my-5 border-t border-ink/10"></div>
        <div className="flex justify-between font-semibold"><span>Total</span><span>${subtotal.toFixed(2)}</span></div>
        <Link to="/checkout" className="primary-button mt-6 w-full justify-center">Head to checkout</Link>
        <p className="mt-4 text-center text-xs text-ink/45">Taxes and shipping are calculated at checkout.</p>
      </aside>
    </div>
  </PageContainer>;
}
