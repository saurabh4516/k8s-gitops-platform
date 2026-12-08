export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: string | number;
  imageUrl?: string | null;
  inventory: number;
  category: Category;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
}

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: string | number;
  product?: Product;
}

export interface Order {
  id: string;
  status: string;
  total: string | number;
  createdAt: string;
  items: OrderItem[];
}

export interface ApiResponse<T> {
  data: T;
  meta?: { page: number; limit: number; total: number };
}
