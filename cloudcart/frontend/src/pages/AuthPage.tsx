import { FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { PageContainer } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../lib/api";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { customer, signIn, signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/";
  if (customer) return <Navigate to={from} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") await signUp(name, email, password);
      else await signIn(email, password);
      navigate(from, { replace: true });
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  }
  return <PageContainer>
    <div className="mx-auto max-w-md rounded-3xl bg-white p-7 shadow-soft md:p-10">
      <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest"><LockKeyhole size={21} /></div>
      <p className="eyebrow">YOUR LITTLE CORNER</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{mode === "register" ? "Join CloudCart" : "Welcome back"}</h1>
      <p className="mt-2 text-sm leading-6 text-ink/55">{mode === "register" ? "Create an account to check out and keep track of your orders." : "Sign in to pick up right where you left off."}</p>
      {error && <div role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      <form onSubmit={submit} className="mt-7 space-y-4">
        {mode === "register" && <label className="form-label">Your name<input className="form-input" required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} autoComplete="name" /></label>}
        <label className="form-label">Email address<input className="form-input" required type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label>
        <label className="form-label">Password<input className="form-input" required type="password" minLength={mode === "register" ? 10 : 1} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} />{mode === "register" && <span className="mt-1 block text-xs font-normal text-ink/45">At least 10 characters, including upper- and lowercase letters and a number.</span>}</label>
        <button disabled={loading} className="primary-button w-full justify-center disabled:opacity-60">{loading ? "One moment..." : mode === "register" ? "Create your account" : "Sign in"} <ArrowRight size={16} /></button>
      </form>
      <p className="mt-6 text-center text-sm text-ink/55">{mode === "register" ? "Already have an account?" : "New around here?"} <Link className="font-semibold text-forest underline" to={mode === "register" ? "/login" : "/register"}>{mode === "register" ? "Sign in" : "Create an account"}</Link></p>
    </div>
  </PageContainer>;
}
