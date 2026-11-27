import { describe, expect, it, vi } from "vitest";
import type { ProductView } from "../services/product.service";
import { addOrMergeSaleProduct, createDailySaleLine, loadActiveSaleProducts, updateSaleLinePrice } from "./daily-sale-product-picker";

const activeProduct: ProductView = {
  id: "507f1f77bcf86cd799439011", name: "Fish Bun", code: "FB-01", unit: "piece",
  defaultBuyingPrice: "10.25", defaultSellingPrice: "15.50", isActive: true,
  createdAt: "2026-11-27T00:00:00.000Z", updatedAt: "2026-11-27T00:00:00.000Z",
};

describe("Daily sales product picker", () => {
  it("loads matching active products through the existing Product API and excludes inactive results", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      products: [activeProduct, { ...activeProduct, id: "507f1f77bcf86cd799439012", isActive: false }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const products = await loadActiveSaleProducts("Fish bun", undefined, fetcher);

    expect(fetcher).toHaveBeenCalledWith("/api/products?status=active&search=Fish+bun", { cache: "no-store", signal: undefined });
    expect(products).toEqual([activeProduct]);
  });

  it("fills both default prices and preserves manual sale-specific price overrides", () => {
    const line = createDailySaleLine(activeProduct);
    expect(line).toMatchObject({ productId: activeProduct.id, productName: "Fish Bun", quantity: "1", buyingPrice: "10.25", sellingPrice: "15.50" });

    const overridden = updateSaleLinePrice(updateSaleLinePrice(line, "buyingPrice", "11.00"), "sellingPrice", "16.75");
    expect(overridden).toMatchObject({ buyingPrice: "11.00", sellingPrice: "16.75", productName: "Fish Bun" });
    expect(line).toMatchObject({ buyingPrice: "10.25", sellingPrice: "15.50" });
  });

  it("merges repeat selection into the existing line without changing its edited prices", () => {
    const line = updateSaleLinePrice(updateSaleLinePrice(createDailySaleLine(activeProduct), "buyingPrice", "11.00"), "sellingPrice", "16.75");
    expect(addOrMergeSaleProduct([line], activeProduct)).toEqual([{ ...line, quantity: "2" }]);
  });
});
