import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { PageContainer } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { getErrorMessage, orderApi } from "../lib/api";
import { ApiResponse, Order } from "../types";

export function CheckoutPage() {
  const { customer } = useAuth();
  const { items, subtotal, clear } = useCart();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  async function placeOrder(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await orderApi.post<ApiResponse<Order>>("/api/orders", {
        items: items.map(item => ({ productId: item.product.id, quantity: item.quantity }))
      });
      clear();
      navigate(`/confirmation/${response.data.data.id}`);
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  }
  if (!customer) return <Navigate to="/login" state={{ from: "/checkout" }} replace />;
  if (!items.length) return <Navigate to="/cart" replace />;
  return <PageContainer>
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_340px]">
      <div>
        <p className="eyebrow">ALMOST YOURS</p><h1 className="section-title">Checkout</h1>
        <div className="mt-7 rounded-2xl bg-white p-6">
          <h2 className="font-semibold">Your details</h2><p className="mt-2 text-sm text-ink/60">{customer.name}<br />{customer.email}</p>
          <p className="mt-4 text-xs leading-5 text-ink/45">Orders are created for your account and the total is calculated using current product prices and stock.</p>
        </div>
        {error && <div role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        <form onSubmit={placeOrder} className="mt-6">
          <button disabled={loading} className="primary-button w-full justify-center disabled:opacity-60">{loading ? "Placing your order..." : "Place order"} <span aria-hidden="true">·</span> ${subtotal.toFixed(2)}</button>
        </form>
      </div>
      <aside className="h-fit rounded-2xl bg-white p-6">
        <h2 className="font-semibold">Your bag</h2>
        <div className="mt-4 space-y-4">{items.map(line => <div key={line.product.id} className="flex justify-between gap-4 text-sm"><span className="text-ink/65">{line.quantity} × {line.product.name}</span><span>${(Number(line.product.price) * line.quantity).toFixed(2)}</span></div>)}</div>
        <div className="my-5 border-t border-ink/10"></div><div className="flex justify-between font-semibold"><span>Total</span><span>${subtotal.toFixed(2)}</span></div>
      </aside>
    </div>
  </PageContainer>;
}
