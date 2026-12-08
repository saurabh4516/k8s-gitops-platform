import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { Prisma, PrismaClient } from "@prisma/client";
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";
import winston from "winston";
import { z, ZodError } from "zod";

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});

const productInput = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(5000),
  price: z.number().positive().max(1000000),
  imageUrl: z.string().url().optional().nullable(),
  inventory: z.number().int().min(0).max(1000000),
  categoryId: z.string().min(1)
});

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
      logger.info("http_request", { ...labels, service: "product-service" });
    });
    next();
  });

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ data: { status: "ok", service: "product-service", version: process.env.npm_package_version || "1.0.0", database: "connected" } });
    } catch (error) {
      logger.error("health_check_failed", { error });
      res.status(503).json({ error: { message: "Database unavailable" } });
    }
  });
  app.get("/metrics", async (_req, res) => {
    res.setHeader("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  });

  app.get("/api/categories", async (_req, res, next) => {
    try {
      res.json({ data: await prisma.category.findMany({ orderBy: { name: "asc" } }) });
    } catch (error) { next(error); }
  });
  app.get("/api/products", async (req, res, next) => {
    try {
      const query = z.object({
        search: z.string().max(120).optional(),
        category: z.string().optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(24)
      }).parse(req.query);
      const where: Prisma.ProductWhereInput = {};
      if (query.search) where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } }
      ];
      if (query.category) where.category = { slug: query.category };
      const [products, total] = await Promise.all([
        prisma.product.findMany({
          where, include: { category: true }, orderBy: { createdAt: "desc" },
          skip: (query.page - 1) * query.limit, take: query.limit
        }),
        prisma.product.count({ where })
      ]);
      res.json({ data: products, meta: { page: query.page, limit: query.limit, total } });
    } catch (error) { next(error); }
  });
  app.get("/api/products/:id", async (req, res, next) => {
    try {
      const product = await prisma.product.findUnique({ where: { id: req.params.id }, include: { category: true } });
      if (!product) return res.status(404).json({ error: { message: "Product not found" } });
      res.json({ data: product });
    } catch (error) { next(error); }
  });
  app.post("/api/products", requireAdmin, async (req, res, next) => {
    try {
      const input = productInput.parse(req.body);
      const product = await prisma.product.create({
        data: { ...input, price: new Prisma.Decimal(input.price) },
        include: { category: true }
      });
      res.status(201).json({ data: product });
    } catch (error) { next(error); }
  });
  app.patch("/api/products/:id", requireAdmin, async (req, res, next) => {
    try {
      const input = productInput.partial().parse(req.body);
      const product = await prisma.product.update({
        where: { id: req.params.id },
        data: { ...input, ...(input.price !== undefined ? { price: new Prisma.Decimal(input.price) } : {}) },
        include: { category: true }
      });
      res.json({ data: product });
    } catch (error) { next(error); }
  });
  app.patch("/api/products/:id/inventory", requireAdmin, async (req, res, next) => {
    try {
      const { inventory } = z.object({ inventory: z.number().int().min(0).max(1000000) }).parse(req.body);
      const product = await prisma.product.update({ where: { id: req.params.id }, data: { inventory }, include: { category: true } });
      res.json({ data: product });
    } catch (error) { next(error); }
  });
  app.post("/api/products/:id/reserve", requireAdmin, async (req, res, next) => {
    try {
      const { quantity } = z.object({ quantity: z.number().int().min(1).max(1000) }).parse(req.body);
      const result = await prisma.product.updateMany({
        where: { id: req.params.id, inventory: { gte: quantity } },
        data: { inventory: { decrement: quantity } }
      });
      if (result.count !== 1) return res.status(409).json({ error: { message: "Product is unavailable or stock is insufficient" } });
      const product = await prisma.product.findUnique({ where: { id: req.params.id }, include: { category: true } });
      res.json({ data: product });
    } catch (error) { next(error); }
  });
  app.post("/api/products/:id/release", requireAdmin, async (req, res, next) => {
    try {
      const { quantity } = z.object({ quantity: z.number().int().min(1).max(1000) }).parse(req.body);
      const product = await prisma.product.update({
        where: { id: req.params.id },
        data: { inventory: { increment: quantity } },
        include: { category: true }
      });
      res.json({ data: product });
    } catch (error) { next(error); }
  });
  app.delete("/api/products/:id", requireAdmin, async (req, res, next) => {
    try {
      await prisma.product.delete({ where: { id: req.params.id } });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.use((_req, res) => res.status(404).json({ error: { message: "Route not found" } }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) return res.status(400).json({ error: { message: "Invalid request", details: error.flatten() } });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return res.status(404).json({ error: { message: "Resource not found" } });
      if (error.code === "P2002") return res.status(409).json({ error: { message: "Resource already exists" } });
      if (error.code === "P2003") return res.status(409).json({ error: { message: "Resource is in use" } });
    }
    logger.error("request_failed", { error });
    res.status(500).json({ error: { message: "Internal server error" } });
  });
  return { app, prisma };

  function requireAdmin(req: Request, res: Response, next: NextFunction) {
    const secret = process.env.ADMIN_API_KEY;
    if (!secret || req.header("x-admin-api-key") !== secret) return res.status(403).json({ error: { message: "Administrator access required" } });
    next();
  }
}
