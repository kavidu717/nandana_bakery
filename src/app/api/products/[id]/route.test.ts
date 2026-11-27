import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProduct, updateProduct } from "../../../../services/product.service";
import { ProductNotFoundError } from "../../../../lib/api/product-errors";
import { GET, PATCH } from "./route";

vi.mock("../../../../services/product.service", () => ({
  getProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

const product = {
  id: "507f1f77bcf86cd799439011",
  name: "Fish Bun",
  code: "FB-01",
  unit: "piece",
  defaultBuyingPrice: "12.30",
  defaultSellingPrice: "18.50",
  isActive: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const context = (id: string) => ({ params: Promise.resolve({ id }) });

describe("Single product API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects malformed ObjectIds before querying the service", async () => {
    const response = await GET(new Request("http://localhost/api/products/nope"), context("nope"));
    expect(response.status).toBe(400);
    expect(getProduct).not.toHaveBeenCalled();
  });

  it("returns a product and maps missing products to 404", async () => {
    vi.mocked(getProduct).mockResolvedValueOnce(product).mockRejectedValueOnce(new ProductNotFoundError());

    const found = await GET(new Request("http://localhost/api/products/507f1f77bcf86cd799439011"), context("507f1f77bcf86cd799439011"));
    const missing = await GET(new Request("http://localhost/api/products/507f1f77bcf86cd799439012"), context("507f1f77bcf86cd799439012"));

    expect(found.status).toBe(200);
    expect((await found.json()).product).toEqual(product);
    expect(missing.status).toBe(404);
  });

  it("supports partial updates and deactivation", async () => {
    vi.mocked(updateProduct).mockResolvedValue(product);
    const response = await PATCH(new Request("http://localhost/api/products/507f1f77bcf86cd799439011", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: false }),
    }), context("507f1f77bcf86cd799439011"));

    expect(response.status).toBe(200);
    expect(updateProduct).toHaveBeenCalledWith("507f1f77bcf86cd799439011", { isActive: false });
  });
});
