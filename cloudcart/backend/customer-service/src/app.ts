import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt, { JwtPayload } from "jsonwebtoken";
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";
import winston from "winston";
import { z, ZodError } from "zod";

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/),
  phone: z.string().trim().max(30).optional()
});
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional()
}).strict();
type AuthRequest = Request & { customerId?: string };
const safeCustomer = { id: true, name: true, email: true, phone: true, address: true, createdAt: true, updatedAt: true } as const;

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters");
  return secret;
}

function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: { message: "Authentication required" } });
  try {
    const decoded = jwt.verify(token, jwtSecret());
    if (typeof decoded === "string" || typeof (decoded as JwtPayload).sub !== "string") {
      return res.status(401).json({ error: { message: "Invalid authentication token" } });
    }
    (req as AuthRequest).customerId = (decoded as JwtPayload).sub;
    next();
  } catch {
    return res.status(401).json({ error: { message: "Invalid or expired authentication token" } });
  }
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
      logger.info("http_request", { ...labels, service: "customer-service" });
    });
    next();
  });

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ data: { status: "ok", service: "customer-service", version: process.env.npm_package_version || "1.0.0", database: "connected" } });
    } catch (error) {
      logger.error("health_check_failed", { error });
      res.status(503).json({ error: { message: "Database unavailable" } });
    }
  });
  app.get("/metrics", async (_req, res) => {
    res.setHeader("Content-Type", registry.contentType);
    res.end(await registry.metrics());
  });
  app.post("/api/auth/register", async (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body);
      const passwordHash = await bcrypt.hash(input.password, 12);
      const customer = await prisma.customer.create({
        data: { name: input.name, email: input.email.toLowerCase(), passwordHash, phone: input.phone },
        select: safeCustomer
      });
      const token = jwt.sign({}, jwtSecret(), { subject: customer.id, expiresIn: "12h", issuer: "cloudcart-customer-service" });
      res.status(201).json({ data: { customer, token } });
    } catch (error) { next(error); }
  });
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const input = loginSchema.parse(req.body);
      const customer = await prisma.customer.findUnique({ where: { email: input.email.toLowerCase() } });
      if (!customer || !(await bcrypt.compare(input.password, customer.passwordHash))) {
        return res.status(401).json({ error: { message: "Email or password is incorrect" } });
      }
      const token = jwt.sign({}, jwtSecret(), { subject: customer.id, expiresIn: "12h", issuer: "cloudcart-customer-service" });
      const { passwordHash: _passwordHash, ...safe } = customer;
      res.json({ data: { customer: safe, token } });
    } catch (error) { next(error); }
  });
  app.get("/api/customers/me", authenticate, async (req, res, next) => {
    try {
      const customer = await prisma.customer.findUnique({ where: { id: (req as AuthRequest).customerId }, select: safeCustomer });
      if (!customer) return res.status(404).json({ error: { message: "Customer not found" } });
      res.json({ data: customer });
    } catch (error) { next(error); }
  });
  app.patch("/api/customers/me", authenticate, async (req, res, next) => {
    try {
      const input = profileSchema.parse(req.body);
      if (Object.keys(input).length === 0) return res.status(400).json({ error: { message: "Provide at least one profile field" } });
      const customer = await prisma.customer.update({
        where: { id: (req as AuthRequest).customerId },
        data: input,
        select: safeCustomer
      });
      res.json({ data: customer });
    } catch (error) { next(error); }
  });

  app.use((_req, res) => res.status(404).json({ error: { message: "Route not found" } }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) return res.status(400).json({ error: { message: "Invalid request", details: error.flatten() } });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return res.status(404).json({ error: { message: "Customer not found" } });
      if (error.code === "P2002") return res.status(409).json({ error: { message: "An account with this email already exists" } });
    }
    logger.error("request_failed", { error });
    res.status(500).json({ error: { message: "Internal server error" } });
  });
  return { app, prisma };
}
