import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { Product } from "../types";

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart();
  return (
    <article className="group">
      <Link to={`/products/${product.id}`} className={`product-image product-tone-${index % 4} relative block overflow-hidden rounded-2xl`}>
        {product.imageUrl
          ? <img src={product.imageUrl} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <span className="product-placeholder" aria-hidden="true">{product.category?.name || "CloudCart"}</span>}
        <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink opacity-0 shadow-soft transition group-hover:opacity-100"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="flex items-start justify-between gap-3 pt-4">
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">{product.category?.name}</p>
          <Link to={`/products/${product.id}`} className="font-semibold text-ink hover:text-forest">{product.name}</Link>
          <p className="mt-1 text-sm text-ink/55">${Number(product.price).toFixed(2)}</p>
        </div>
        <button aria-label={`Add ${product.name} to bag`} disabled={product.inventory < 1} onClick={() => add(product)} className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/10 transition hover:border-forest hover:bg-forest hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
          <ShoppingBag size={16} />
        </button>
      </div>
    </article>
  );
}
