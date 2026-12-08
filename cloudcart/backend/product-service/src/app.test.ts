import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app";

const prismaMock = {
  $queryRaw: vi.fn(),
  category: { findMany: vi.fn() },
  product: {
    findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), create: vi.fn(),
    update: vi.fn(), updateMany: vi.fn(), delete: vi.fn()
  }
};

describe("product service", () => {
  const { app } = createApp(prismaMock as unknown as PrismaClient);
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_API_KEY = "test-admin-api-key";
    prismaMock.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
  });

  it("reports database connectivity and exposes process and HTTP metrics", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.data).toMatchObject({ service: "product-service", database: "connected" });
    const metrics = await request(app).get("/metrics");
    expect(metrics.status).toBe(200);
    expect(metrics.text).toContain("http_requests_total");
    expect(metrics.text).toContain("http_active_requests");
    expect(metrics.text).toContain("cloudcart_process_resident_memory_bytes");
    expect(metrics.text).toContain("cloudcart_process_cpu_user_seconds_total");
  });

  it("lists products using validated search and category filters", async () => {
    prismaMock.product.findMany.mockResolvedValue([{ id: "p1", name: "Mug" }]);
    prismaMock.product.count.mockResolvedValue(1);
    const response = await request(app).get("/api/products?search=mug&category=home");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(prismaMock.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ category: { slug: "home" } })
    }));
  });

  it("creates a product only with the administrator key and valid data", async () => {
    const product = { id: "p1", name: "Mug", price: "15.00" };
    prismaMock.product.create.mockResolvedValue(product);
    const body = { name: "Mug", description: "A handmade ceramic mug", price: 15, inventory: 4, categoryId: "home" };
    expect((await request(app).post("/api/products").send(body)).status).toBe(403);
    const created = await request(app).post("/api/products").set("x-admin-api-key", "test-admin-api-key").send(body);
    expect(created.status).toBe(201);
    expect(created.body.data).toEqual(product);
    expect(prismaMock.product.create).toHaveBeenCalledOnce();
  });

  it("rejects invalid pagination and reports missing products", async () => {
    expect((await request(app).get("/api/products?page=0")).status).toBe(400);
    prismaMock.product.findUnique.mockResolvedValue(null);
    expect((await request(app).get("/api/products/missing")).status).toBe(404);
  });

  it("updates products and prevents deletion without administrator authorization", async () => {
    prismaMock.product.update.mockResolvedValue({ id: "p1", name: "Updated mug" });
    const updated = await request(app).patch("/api/products/p1")
      .set("x-admin-api-key", "test-admin-api-key").send({ name: "Updated mug" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Updated mug");
    expect((await request(app).delete("/api/products/p1")).status).toBe(403);
    prismaMock.product.delete.mockResolvedValue({ id: "p1" });
    expect((await request(app).delete("/api/products/p1").set("x-admin-api-key", "test-admin-api-key")).status).toBe(204);
  });
});
