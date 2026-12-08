import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { OrderStatus, Prisma, PrismaClient } from "@prisma/client";
import jwt, { JwtPayload } from "jsonwebtoken";
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";
import winston from "winston";
import { z, ZodError } from "zod";

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});
type AuthRequest = Request & { customerId?: string };
const createOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1).max(100)
  })).min(1).max(50)
});
const statusSchema = z.object({ status: z.nativeEnum(OrderStatus) });

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters");
  return value;
}

function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: { message: "Authentication required" } });
  try {
    const claims = jwt.verify(token, secret()) as JwtPayload;
    if (typeof claims.sub !== "string") return res.status(401).json({ error: { message: "Invalid authentication token" } });
    (req as AuthRequest).customerId = claims.sub;
    next();
  } catch {
    return res.status(401).json({ error: { message: "Invalid or expired authentication token" } });
  }
}

async function productRequest(productId: string, action: "reserve" | "release", quantity: number) {
  const base = process.env.PRODUCT_SERVICE_URL || "http://localhost:3001";
  const response = await fetch(`${base}/api/products/${encodeURIComponent(productId)}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-admin-api-key": process.env.ADMIN_API_KEY || "" },
    body: JSON.stringify({ quantity }),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    const failure = new Error(payload?.error?.message || `Product service returned ${response.status}`);
    Object.assign(failure, { status: response.status });
    throw failure;
  }
  return response.json();
}

interface ProductSnapshot {
  id: string;
  name: string;
  description: string;
  price: string | number;
  imageUrl: string | null;
  inventory: number;
  category: { id: string; name: string; slug: string };
}

async function getProduct(productId: string): Promise<ProductSnapshot> {
  const base = process.env.PRODUCT_SERVICE_URL || "http://localhost:3001";
  const response = await fetch(`${base}/api/products/${encodeURIComponent(productId)}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    const failure = new Error("Product service could not provide product details");
    Object.assign(failure, { status: 502 });
    throw failure;
  }
  const payload = await response.json() as { data: ProductSnapshot };
  return payload.data;
}

async function includeProducts<T extends { items: Array<{ productId: string }> }>(order: T) {
  const items = await Promise.all(order.items.map(async item => ({ ...item, product: await getProduct(item.productId) })));
  return { ...order, items };
}

export function createApp(prisma: PrismaClient = new PrismaClient()) {
  const app = express();
  const registry = new Registry();
  collectDefaultMetrics({ register: registry, prefix: "cloudcart_" });
  const requests = new Counter({ name: "http_requests_total", help: "Total HTTP requests", labelNames: ["method", "route", "status"], registers: [registry] });
  const errors = new Counter({ name: "http_errors_total", help: "Total HTTP error responses", labelNames: ["method", "route", "status"], registers: [registry] });
  const duration = new Histogram({ name: "http_request_duration_seconds", help: "HTTP request duration in seconds", labelNames: ["method", "route", "status"], buckets: [0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5], registers: [registry] });
  const active = new Gauge({ name: "http_active_requests", help: "Number of active HTTP requests", registers: [registry] });

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173" }));
  app.use(express.json({ limit: "1mb" }));
  app.use((req, res, next) => {
    active.inc();
    const end = duration.startTimer();
    res.on("finish", () => {
      active.dec();
      const labels = { method: req.method, route: req.route?.path || req.path, status: String(res.statusCode) };
      requests.inc(labels);
      if (res.statusCode >= 400) errors.inc(labels);
      end(labels);
      logger.info("http_request", { ...labels, service: "order-service" });
    });
    next();
  });

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ data: { status: "ok", service: "order-service", version: process.env.npm_package_version || "1.0.0", database: "connected" } });
    } catch (error) {
      logger.error("health_check_failed", { error });
      res.status(503).json({ error: { message: "Database unavailable" } });
    }
  });
  app.get("/metrics", async (_req, res) => {
    res.setHeader("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  });
  app.post("/api/orders", authenticate, async (req, res, next) => {
    const reserved: Array<{ productId: string; quantity: number }> = [];
    try {
      const { items } = createOrderSchema.parse(req.body);
      const quantities = new Map<string, number>();
      for (const item of items) quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
      const orderItems: Array<{ productId: string; quantity: number; unitPrice: Prisma.Decimal }> = [];
      let total = new Prisma.Decimal(0);
      for (const [productId, quantity] of quantities) {
        await productRequest(productId, "reserve", quantity);
        reserved.push({ productId, quantity });
        const product = await getProduct(productId);
        const price = new Prisma.Decimal(product.price);
        total = total.plus(price.mul(quantity));
        orderItems.push({ productId, quantity, unitPrice: price });
      }
      const order = await prisma.order.create({
        data: {
          customerId: (req as AuthRequest).customerId!,
          total,
          items: { create: orderItems }
        },
        include: { items: true }
      });
      res.status(201).json({ data: order });
    } catch (error) {
      const releases = await Promise.allSettled(reserved.map(item => productRequest(item.productId, "release", item.quantity)));
      if (releases.some(result => result.status === "rejected")) logger.error("inventory_release_failed", { reserved });
      next(error);
    }
  });
  app.get("/api/orders", authenticate, async (req, res, next) => {
    try {
      const orders = await prisma.order.findMany({
        where: { customerId: (req as AuthRequest).customerId },
        include: { items: true },
        orderBy: { createdAt: "desc" }
      });
      res.json({ data: await Promise.all(orders.map(order => includeProducts(order))) });
    } catch (error) { next(error); }
  });
  app.get("/api/orders/:id", authenticate, async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: req.params.id, customerId: (req as AuthRequest).customerId },
        include: { items: true }
      });
      if (!order) return res.status(404).json({ error: { message: "Order not found" } });
      res.json({ data: await includeProducts(order) });
    } catch (error) { next(error); }
  });
  app.post("/api/orders/:id/cancel", authenticate, async (req, res, next) => {
    try {
      const order = await prisma.order.findFirst({
        where: { id: req.params.id, customerId: (req as AuthRequest).customerId },
        include: { items: true }
      });
      if (!order) return res.status(404).json({ error: { message: "Order not found" } });
      if (order.status !== OrderStatus.PENDING) return res.status(409).json({ error: { message: "Only pending orders can be cancelled" } });
      const changed = await prisma.order.updateMany({
        where: { id: order.id, customerId: order.customerId, status: OrderStatus.PENDING },
        data: { status: OrderStatus.CANCELLED }
      });
      if (!changed.count) return res.status(409).json({ error: { message: "Order status changed; refresh and try again" } });
      try {
        await Promise.all(order.items.map(item => productRequest(item.productId, "release", item.quantity)));
      } catch (error) {
        logger.error("cancelled_order_inventory_release_failed", { orderId: order.id, error });
        return res.status(502).json({ error: { message: "Order cancelled, but inventory restoration is pending" } });
      }
      const updated = await prisma.order.findUnique({ where: { id: order.id }, include: { items: true } });
      res.json({ data: updated ? await includeProducts(updated) : updated });
    } catch (error) { next(error); }
  });
  app.patch("/api/orders/:id/status", async (req, res, next) => {
    try {
      if (!process.env.ADMIN_API_KEY || req.header("x-admin-api-key") !== process.env.ADMIN_API_KEY) {
        return res.status(403).json({ error: { message: "Administrator access required" } });
      }
      const { status } = statusSchema.parse(req.body);
      const existing = await prisma.order.findUnique({ where: { id: req.params.id }, include: { items: true } });
      if (!existing) return res.status(404).json({ error: { message: "Order not found" } });
      const order = await prisma.order.update({
        where: { id: req.params.id }, data: { status },
        include: { items: true }
      });
      if (status === OrderStatus.CANCELLED && existing.status !== OrderStatus.CANCELLED) {
        try {
          await Promise.all(existing.items.map(item => productRequest(item.productId, "release", item.quantity)));
        } catch (error) {
          logger.error("admin_cancel_inventory_release_failed", { orderId: order.id, error });
          return res.status(502).json({ error: { message: "Order updated, but inventory restoration is pending" } });
        }
      }
      res.json({ data: await includeProducts(order) });
    } catch (error) { next(error); }
  });

  app.use((_req, res) => res.status(404).json({ error: { message: "Route not found" } }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) return res.status(400).json({ error: { message: "Invalid request", details: error.flatten() } });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return res.status(404).json({ error: { message: "Resource not found" } });
      if (error.code === "P2003") return res.status(400).json({ error: { message: "Customer or product does not exist" } });
    }
    const status = (error as Error & { status?: number }).status;
    if (status === 409) return res.status(409).json({ error: { message: error instanceof Error ? error.message : "Product is unavailable" } });
    if (status === 404) return res.status(400).json({ error: { message: "A requested product does not exist" } });
    if (status === 502) return res.status(502).json({ error: { message: "Product service is unavailable" } });
    if (error instanceof TypeError || (error instanceof Error && error.name === "TimeoutError")) {
      logger.error("product_service_unavailable", { error });
      return res.status(502).json({ error: { message: "Product service is unavailable" } });
    }
    logger.error("request_failed", { error });
    res.status(500).json({ error: { message: "Internal server error" } });
  });
  return { app, prisma };
}
