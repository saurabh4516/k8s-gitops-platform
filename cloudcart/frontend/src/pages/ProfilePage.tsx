import { FormEvent, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { ErrorMessage, Loading } from "../components/Feedback";
import { PageContainer } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { Customer } from "../types";
import { customerApi, getErrorMessage } from "../lib/api";

export function ProfilePage() {
  const { customer, token } = useAuth();
  const [profile, setProfile] = useState<Customer | null>(customer);
  const [name, setName] = useState(customer?.name || "");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [address, setAddress] = useState(customer?.address || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!customer) return;
    customerApi.get<{ data: Customer }>("/api/customers/me")
      .then(response => {
        setProfile(response.data.data);
        setName(response.data.data.name);
        setPhone(response.data.data.phone || "");
        setAddress(response.data.data.address || "");
      })
      .catch(reason => setError(getErrorMessage(reason)))
      .finally(() => setLoading(false));
  }, [token, customer]);
  if (!customer) return <Navigate to="/login" state={{ from: "/profile" }} replace />;
  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await customerApi.patch<{ data: Customer }>("/api/customers/me", { name, phone: phone || null, address: address || null });
      setProfile(response.data.data);
      localStorage.setItem("cloudcart-customer", JSON.stringify(response.data.data));
      setMessage("Your details have been saved.");
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setSaving(false); }
  }
  return <PageContainer>
    <p className="eyebrow">YOUR CLOUDCART</p><h1 className="section-title">A little about you</h1>
    {loading ? <Loading /> : <div className="mt-8 grid gap-8 md:grid-cols-[1fr_280px]">
      <form onSubmit={save} className="rounded-2xl bg-white p-6 md:p-8">
        {error && <ErrorMessage message={error} />}
        {message && <p role="status" className="mb-5 rounded-xl bg-mint px-4 py-3 text-sm text-forest">{message}</p>}
        <label className="form-label">Name<input className="form-input" required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label>
        <label className="form-label mt-5">Email address<input className="form-input cursor-not-allowed bg-cream" readOnly value={profile?.email || customer.email} /></label>
        <label className="form-label mt-5">Phone number<input className="form-input" maxLength={30} value={phone} onChange={event => setPhone(event.target.value)} /></label>
        <label className="form-label mt-5">Shipping address<textarea className="form-input min-h-24 resize-y" maxLength={500} value={address} onChange={event => setAddress(event.target.value)} /></label>
        <button disabled={saving} className="primary-button mt-6 disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button>
      </form>
      <aside className="h-fit rounded-2xl bg-mint p-6"><p className="eyebrow">A GOOD THING</p><h2 className="mt-2 text-xl font-semibold">Your account, your way.</h2><p className="mt-3 text-sm leading-6 text-ink/60">Keep your details up to date to make future checkouts a little easier.</p></aside>
    </div>}
  </PageContainer>;
}
