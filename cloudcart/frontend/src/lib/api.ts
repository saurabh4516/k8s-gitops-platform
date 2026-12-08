import axios from "axios";

const api = (baseURL: string, authenticated = false) => {
  const client = axios.create({ baseURL, headers: { "Content-Type": "application/json" }, timeout: 10000 });
  client.interceptors.request.use(config => {
    const token = authenticated ? localStorage.getItem("cloudcart-token") : null;
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  return client;
};

const productApi = api(import.meta.env.VITE_PRODUCT_API_URL || "http://localhost:3001");
const orderApi = api(import.meta.env.VITE_ORDER_API_URL || "http://localhost:3002", true);
const customerApi = api(import.meta.env.VITE_CUSTOMER_API_URL || "http://localhost:3003", true);

export { productApi, orderApi, customerApi };
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: string } }>(error)) {
    return error.response?.data?.error?.message || "The service could not be reached. Please try again.";
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
