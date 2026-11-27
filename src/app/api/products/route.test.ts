import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProduct, listProducts } from "../../../services/product.service";
import { DuplicateProductCodeError } from "../../../lib/api/product-errors";
import { GET, POST } from "./route";

vi.mock("../../../services/product.service", () => ({
  createProduct: vi.fn(),
  listProducts: vi.fn(),
}));

const product = {
  id: "507f1f77bcf86cd799439011",
  name: "Fish Bun",
  code: "FB-01",
  unit: "piece",
  defaultBuyingPrice: "12.30",
  defaultSellingPrice: "18.50",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("Products collection API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists active products by default with search and status filters", async () => {
    vi.mocked(listProducts).mockResolvedValue([product]);

    const response = await GET(new Request("http://localhost/api/products?search=bun&status=inactive"));

    expect(response.status).toBe(200);
    expect(listProducts).toHaveBeenCalledWith({ search: "bun", status: "inactive" });
    expect(await response.json()).toEqual({ products: [product] });
  });

  it("rejects unsupported status filters", async () => {
    const response = await GET(new Request("http://localhost/api/products?status=deleted"));

    expect(response.status).toBe(400);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("validates and creates products with normalized codes", async () => {
    vi.mocked(createProduct).mockResolvedValue(product);
    const response = await POST(new Request("http://localhost/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: " Fish Bun ",
        code: "fb-01",
        unit: "piece",
        defaultBuyingPrice: "12.3",
        defaultSellingPrice: "18.5",
      }),
    }));

    expect(response.status).toBe(201);
    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({
      name: "Fish Bun",
      code: "FB-01",
      defaultBuyingPrice: "12.30",
      defaultSellingPrice: "18.50",
    }));
  });

  it("returns 400 for invalid product data and 409 for duplicate codes", async () => {
    const invalid = await POST(new Request("http://localhost/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "", code: "", unit: "", defaultBuyingPrice: "-1", defaultSellingPrice: "2" }),
    }));
    expect(invalid.status).toBe(400);

    vi.mocked(createProduct).mockRejectedValue(new DuplicateProductCodeError());
    const duplicate = await POST(new Request("http://localhost/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Fish Bun", code: "FB-01", unit: "piece", defaultBuyingPrice: "1", defaultSellingPrice: "2" }),
    }));
    expect(duplicate.status).toBe(409);
  });
});
