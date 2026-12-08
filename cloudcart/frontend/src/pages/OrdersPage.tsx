import { PackageCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ErrorMessage, Loading } from "../components/Feedback";
import { PageContainer } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, orderApi } from "../lib/api";
import { ApiResponse, Order } from "../types";

export function OrdersPage() {
  const { customer } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function load() {
    setLoading(true);
    try { setOrders((await orderApi.get<ApiResponse<Order[]>>("/api/orders")).data.data); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (customer) void load(); }, [customer]);
  if (!customer) return <Navigate to="/login" state={{ from: "/orders" }} replace />;
  return <PageContainer>
    <p className="eyebrow">YOUR CLOUDCART</p><h1 className="section-title">Order history</h1>
    {loading ? <Loading /> : error ? <ErrorMessage message={error} retry={() => void load()} /> : orders.length === 0
      ? <div className="mt-8 rounded-2xl bg-white px-6 py-14 text-center"><PackageCheck className="mx-auto text-forest" size={32} /><h2 className="mt-4 text-xl font-semibold">Your first order is waiting</h2><p className="mt-2 text-sm text-ink/55">Your CloudCart orders will show up here.</p><Link to="/" className="primary-button mx-auto mt-6">Explore the shop</Link></div>
      : <div className="mt-8 space-y-4">{orders.map(order => <Link key={order.id} to={`/confirmation/${order.id}`} className="block rounded-2xl bg-white p-5 transition hover:shadow-soft md:flex md:items-center md:justify-between">
        <div><p className="font-semibold">Order #{order.id.slice(-8).toUpperCase()}</p><p className="mt-1 text-sm text-ink/50">{new Date(order.createdAt).toLocaleDateString()} · {order.items.length} item{order.items.length === 1 ? "" : "s"}</p></div>
        <div className="mt-4 flex items-center gap-4 md:mt-0"><span className="status-pill">{order.status.toLowerCase()}</span><strong>${Number(order.total).toFixed(2)}</strong></div>
      </Link>)}</div>}
  </PageContainer>;
}
