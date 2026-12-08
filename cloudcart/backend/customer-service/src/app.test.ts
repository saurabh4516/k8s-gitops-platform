import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app";

const customerCreate = vi.fn();
const customerFindUnique = vi.fn();
const customerUpdate = vi.fn();
const prismaMock = {
  $queryRaw: vi.fn(),
  customer: { create: customerCreate, findUnique: customerFindUnique, update: customerUpdate }
};
const customer = {
  id: "customer-1", name: "Sam Customer", email: "sam@example.com",
  phone: null, address: null,
  createdAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-01T00:00:00Z")
};

describe("customer service", () => {
  const { app } = createApp(prismaMock as unknown as PrismaClient);
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "unit-test-secret-that-is-long-enough-123456";
    prismaMock.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    customerCreate.mockImplementation(async ({ data }) => {
      const { passwordHash: _passwordHash, ...safeData } = data;
      return { ...customer, ...safeData };
    });
  });

  it("registers customers with bcrypt hashes and never returns the hash", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Sam Customer", email: "Sam@example.com", password: "A_securePass9"
    });
    expect(response.status).toBe(201);
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.customer.passwordHash).toBeUndefined();
    const saved = customerCreate.mock.calls[0][0].data;
    expect(saved.email).toBe("sam@example.com");
    expect(saved.passwordHash).not.toBe("A_securePass9");
    expect(await bcrypt.compare("A_securePass9", saved.passwordHash)).toBe(true);
  });

  it("authenticates with the stored hash and rejects incorrect credentials", async () => {
    customerFindUnique.mockResolvedValue({ ...customer, passwordHash: await bcrypt.hash("A_securePass9", 4) });
    const login = await request(app).post("/api/auth/login").send({ email: "sam@example.com", password: "A_securePass9" });
    expect(login.status).toBe(200);
    expect(login.body.data.customer.passwordHash).toBeUndefined();
    expect(login.body.data.token).toBeTruthy();
    const denied = await request(app).post("/api/auth/login").send({ email: "sam@example.com", password: "wrong-password" });
    expect(denied.status).toBe(401);
  });

  it("protects the profile endpoint and returns health and metrics", async () => {
    expect((await request(app).get("/api/customers/me")).status).toBe(401);
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.data).toMatchObject({ service: "customer-service", database: "connected" });
    const metrics = await request(app).get("/metrics");
    expect(metrics.status).toBe(200);
    expect(metrics.text).toContain("http_requests_total");
  });
});
