import { ArrowLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageContainer } from "../components/Layout";
import { ErrorMessage, Loading } from "../components/Feedback";
import { useCart } from "../context/CartContext";
import { getErrorMessage, productApi } from "../lib/api";
import { ApiResponse, Product } from "../types";

export function ProductPage() {
  const { id = "" } = useParams();
  const { add, items, setQuantity } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const line = items.find(item => item.product.id === id);
  useEffect(() => {
    let active = true;
    productApi.get<ApiResponse<Product>>(`/api/products/${id}`)
      .then(response => { if (active) setProduct(response.data.data); })
      .catch(reason => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <PageContainer><Loading /></PageContainer>;
  if (error || !product) return <PageContainer><ErrorMessage message={error || "Product not found"} /><Link to="/" className="text-sm font-semibold text-forest">Back to shop</Link></PageContainer>;
  return <PageContainer>
    <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-ink/55 hover:text-ink"><ArrowLeft size={16} /> Back to all finds</Link>
    <div className="grid gap-10 md:grid-cols-2 md:gap-16">
      <div className="product-image product-tone-1 overflow-hidden rounded-[2rem]">
        {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full min-h-[350px] w-full object-cover md:min-h-[540px]" /> : <div className="product-placeholder min-h-[350px] md:min-h-[540px]">{product.category.name}</div>}
      </div>
      <div className="flex flex-col justify-center">
        <p className="eyebrow">{product.category.name}</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink md:text-5xl">{product.name}</h1>
        <p className="mt-5 text-xl font-medium">${Number(product.price).toFixed(2)}</p>
        <p className="mt-6 max-w-lg leading-7 text-ink/60">{product.description}</p>
        <p className={`mt-5 text-sm ${product.inventory ? "text-forest" : "text-red-600"}`}>{product.inventory ? `${product.inventory} in stock and ready to go` : "Currently out of stock"}</p>
        {line
          ? <div className="mt-8 flex items-center gap-4"><div className="flex items-center rounded-full border border-ink/10"><button className="p-3" aria-label="Decrease quantity" onClick={() => setQuantity(id, line.quantity - 1)}><Minus size={15} /></button><span className="w-8 text-center text-sm">{line.quantity}</span><button className="p-3" aria-label="Increase quantity" onClick={() => setQuantity(id, line.quantity + 1)}><Plus size={15} /></button></div><Link to="/cart" className="text-sm font-semibold text-forest underline">View your bag</Link></div>
          : <button disabled={!product.inventory} onClick={() => add(product)} className="primary-button mt-8 w-fit disabled:cursor-not-allowed disabled:opacity-50"><ShoppingBag size={16} /> Add to bag</button>}
        <div className="mt-10 border-t border-ink/10 pt-5 text-sm leading-6 text-ink/55">A good choice, packed with care. Secure checkout and friendly support, every time.</div>
      </div>
    </div>
  </PageContainer>;
}
