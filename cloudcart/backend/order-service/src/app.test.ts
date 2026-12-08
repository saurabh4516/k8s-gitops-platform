import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app";

const orderCreate = vi.fn();
const orderFindMany = vi.fn();
const orderFindFirst = vi.fn();
const prismaMock = {
  $queryRaw: vi.fn(),
  order: { create: orderCreate, findMany: orderFindMany, findFirst: orderFindFirst, updateMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() }
};
const secret = "unit-test-secret-that-is-long-enough-123456";

describe("order service", () => {
  const { app } = createApp(prismaMock as unknown as PrismaClient);
  let token: string;
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = secret;
    process.env.ADMIN_API_KEY = "test-admin-api-key";
    process.env.PRODUCT_SERVICE_URL = "http://product.test";
    token = jwt.sign({}, secret, { subject: "customer-1", expiresIn: "1h" });
    prismaMock.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    orderCreate.mockResolvedValue({ id: "order-1", total: "35.00", status: "PENDING", items: [] });
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/reserve") || url.endsWith("/release")) return new Response(JSON.stringify({ data: {} }), { status: 200 });
      return new Response(JSON.stringify({ data: {
        id: "p1", name: "Sunday Mug", description: "A handmade mug", price: "17.50",
        imageUrl: null, inventory: 10, category: { id: "c1", name: "Home", slug: "home" }
      } }), { status: 200 });
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("creates an authenticated order using current product pricing", async () => {
    const response = await request(app).post("/api/orders")
      .set("authorization", `Bearer ${token}`)
      .send({ items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 1 }] });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.data.id).toBe("order-1");
    expect(orderCreate).toHaveBeenCalledOnce();
    const createData = orderCreate.mock.calls[0][0].data;
    expect(createData.customerId).toBe("customer-1");
    expect(createData.total.toString()).toBe("35");
    expect(createData.items.create).toEqual([{ productId: "p1", quantity: 2, unitPrice: expect.anything() }]);
  });

  it("requires authentication and scopes order history to the signed-in customer", async () => {
    expect((await request(app).post("/api/orders").send({ items: [] })).status).toBe(401);
    orderFindMany.mockResolvedValue([]);
    const response = await request(app).get("/api/orders").set("authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(orderFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: "customer-1" } }));
  });

  it("retrieves a customer order with product details from the product service", async () => {
    orderFindFirst.mockResolvedValue({
      id: "order-1", customerId: "customer-1",
      items: [{ id: "item-1", productId: "p1", quantity: 1, unitPrice: "17.50" }]
    });
    const response = await request(app).get("/api/orders/order-1").set("authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.items[0].product.name).toBe("Sunday Mug");
    expect(orderFindFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "order-1", customerId: "customer-1" }
    }));
  });

  it("reports health and Prometheus metrics", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.data.service).toBe("order-service");
    const metrics = await request(app).get("/metrics");
    expect(metrics.status).toBe(200);
    expect(metrics.text).toContain("http_request_duration_seconds");
  });
});
