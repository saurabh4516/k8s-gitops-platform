import { Check, PackageCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ErrorMessage, Loading } from "../components/Feedback";
import { PageContainer } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, orderApi } from "../lib/api";
import { ApiResponse, Order } from "../types";

export function ConfirmationPage() {
  const { customer } = useAuth();
  const { id = "" } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!customer) return;
    orderApi.get<ApiResponse<Order>>(`/api/orders/${id}`)
      .then(response => setOrder(response.data.data))
      .catch(reason => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false));
  }, [id, customer]);
  if (!customer) return <Navigate to="/login" state={{ from: `/confirmation/${id}` }} replace />;
  return <PageContainer>
    {loading ? <Loading /> : error ? <ErrorMessage message={error} /> : order ? <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-soft md:p-12">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-mint text-forest"><Check size={30} /></div>
      <p className="eyebrow mt-6">THAT'S A WRAP</p><h1 className="mt-2 text-3xl font-semibold">Thanks, {customer.name.split(" ")[0]}!</h1>
      <p className="mt-3 text-sm leading-6 text-ink/55">Your order is in. We'll take it from here and make sure your good things get to you.</p>
      <div className="mt-7 rounded-2xl bg-cream p-5 text-left">
        <div className="flex items-center justify-between"><span className="text-sm text-ink/55">Order</span><span className="font-semibold">#{order.id.slice(-8).toUpperCase()}</span></div>
        <div className="mt-3 flex items-center justify-between"><span className="text-sm text-ink/55">Status</span><span className="status-pill">{order.status.toLowerCase()}</span></div>
        <div className="mt-3 flex items-center justify-between"><span className="text-sm text-ink/55">Total</span><span className="font-semibold">${Number(order.total).toFixed(2)}</span></div>
        <div className="mt-4 border-t border-ink/10 pt-3">{order.items.map(item => <p key={item.id} className="py-1 text-sm text-ink/65">{item.quantity} × {item.product?.name || "CloudCart pick"}</p>)}</div>
      </div>
      <Link to="/orders" className="primary-button mx-auto mt-7"><PackageCheck size={17} /> View your orders</Link>
    </div> : null}
  </PageContainer>;
}
