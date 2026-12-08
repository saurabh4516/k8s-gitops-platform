import { createContext, ReactNode, useContext, useMemo, useState } from "react";
import { customerApi } from "../lib/api";
import { Customer } from "../types";

interface AuthContextValue {
  customer: Customer | null;
  token: string | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<void>;
  signOut(): void;
}
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function storedCustomer(): Customer | null {
  try {
    const value = localStorage.getItem("cloudcart-customer");
    return value ? JSON.parse(value) as Customer : null;
  } catch {
    localStorage.removeItem("cloudcart-customer");
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(storedCustomer);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("cloudcart-token"));

  function saveSession(data: { customer: Customer; token: string }) {
    setCustomer(data.customer);
    setToken(data.token);
    localStorage.setItem("cloudcart-customer", JSON.stringify(data.customer));
    localStorage.setItem("cloudcart-token", data.token);
  }
  async function signIn(email: string, password: string) {
    const response = await customerApi.post<{ data: { customer: Customer; token: string } }>("/api/auth/login", { email, password });
    saveSession(response.data.data);
  }
  async function signUp(name: string, email: string, password: string) {
    const response = await customerApi.post<{ data: { customer: Customer; token: string } }>("/api/auth/register", { name, email, password });
    saveSession(response.data.data);
  }
  function signOut() {
    setCustomer(null);
    setToken(null);
    localStorage.removeItem("cloudcart-customer");
    localStorage.removeItem("cloudcart-token");
  }
  const value = useMemo(() => ({ customer, token, signIn, signUp, signOut }), [customer, token]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
