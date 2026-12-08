import { createContext, ReactNode, useContext, useMemo, useState } from "react";
import { Product } from "../types";

export interface CartLine {
  product: Product;
  quantity: number;
}
interface CartContextValue {
  items: CartLine[];
  count: number;
  subtotal: number;
  add(product: Product): void;
  remove(productId: string): void;
  setQuantity(productId: string, quantity: number): void;
  clear(): void;
}
const CartContext = createContext<CartContextValue | undefined>(undefined);

function storedItems(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem("cloudcart-cart") || "[]");
    return Array.isArray(parsed) ? parsed as CartLine[] : [];
  } catch {
    localStorage.removeItem("cloudcart-cart");
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(storedItems);
  function update(next: CartLine[]) {
    setItems(next);
    localStorage.setItem("cloudcart-cart", JSON.stringify(next));
  }
  function add(product: Product) {
    const existing = items.find(line => line.product.id === product.id);
    update(existing
      ? items.map(line => line.product.id === product.id ? { ...line, quantity: Math.min(product.inventory, line.quantity + 1) } : line)
      : [...items, { product, quantity: 1 }]);
  }
  function remove(productId: string) {
    update(items.filter(line => line.product.id !== productId));
  }
  function setQuantity(productId: string, quantity: number) {
    if (quantity < 1) return remove(productId);
    update(items.map(line => line.product.id === productId
      ? { ...line, quantity: Math.min(line.product.inventory, quantity) }
      : line));
  }
  function clear() { update([]); }
  const value = useMemo(() => ({
    items, count: items.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: items.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0),
    add, remove, setQuantity, clear
  }), [items]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
