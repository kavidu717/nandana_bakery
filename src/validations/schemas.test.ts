import { describe, expect, it } from "vitest";
import { DailySaleCreateSchema, DailySaleUpdateSchema } from "./daily-sale.schema";
import { DailyStockCreateSchema, DailyStockUpdateSchema } from "./daily-stock.schema";
import { ProductCreateSchema, ProductUpdateSchema } from "./product.schema";

const validProductId = "507f1f77bcf86cd799439011";
const secondProductId = "507f1f77bcf86cd799439012";

const validStockItem = {
  productId: validProductId,
  productName: "Fish Bun",
  receivedQuantity: 10,
  buyingPrice: "0.10",
};

const validSaleItem = {
  productId: validProductId,
  productName: "Fish Bun",
  quantity: 3,
  buyingPrice: "0.04",
  sellingPrice: "0.10",
};

describe("Product Zod schemas", () => {
  it("normalizes valid creation fields and defaults active status", () => {
    const result = ProductCreateSchema.parse({
      name: " Fish Bun ",
      code: "fb-01",
      unit: " pieces ",
      defaultBuyingPrice: "0.1",
      defaultSellingPrice: "0.25",
    });

    expect(result).toEqual({
      name: "Fish Bun",
      code: "FB-01",
      unit: "pieces",
      defaultBuyingPrice: "0.10",
      defaultSellingPrice: "0.25",
      isActive: true,
    });
  });

  it("rejects empty names and prices with invalid precision or sign", () => {
    for (const price of ["-1.00", "1.234", "1e2", "90071992547409.92"]) {
      expect(
        ProductCreateSchema.safeParse({
          name: "Fish Bun",
          code: "FB-01",
          unit: "pieces",
          defaultBuyingPrice: price,
          defaultSellingPrice: "1.00",
        }).success,
      ).toBe(false);
    }

    expect(
      ProductCreateSchema.safeParse({
        name: "   ",
        code: "FB-01",
        unit: "pieces",
        defaultBuyingPrice: "1.00",
        defaultSellingPrice: "1.00",
      }).success,
    ).toBe(false);
  });

  it("allows partial updates but rejects an empty update", () => {
    expect(ProductUpdateSchema.parse({ isActive: false })).toEqual({ isActive: false });
    expect(ProductUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe("DailyStock Zod schemas", () => {
  it("accepts valid date-only stock input and canonicalizes prices", () => {
    const result = DailyStockCreateSchema.parse({
      date: "2024-02-29",
      items: [{ ...validStockItem, buyingPrice: "12.3" }],
    });

    expect(result.date).toBe("2024-02-29");
    expect(result.items[0].buyingPrice).toBe("12.30");
  });

  it("rejects impossible dates, malformed ObjectIds, invalid quantities, and empty items", () => {
    expect(
      DailyStockCreateSchema.safeParse({ date: "2026-02-29", items: [validStockItem] }).success,
    ).toBe(false);
    expect(
      DailyStockCreateSchema.safeParse({
        date: "2026-11-27",
        items: [{ ...validStockItem, productId: "507f1f77bcf86cd79943901z" }],
      }).success,
    ).toBe(false);
    expect(
      DailyStockCreateSchema.safeParse({
        date: "2026-11-27",
        items: [{ ...validStockItem, receivedQuantity: 1.5 }],
      }).success,
    ).toBe(false);
    expect(DailyStockCreateSchema.safeParse({ date: "2026-11-27", items: [] }).success).toBe(false);
  });

  it("rejects duplicate product IDs and invalid partial updates", () => {
    expect(
      DailyStockCreateSchema.safeParse({
        date: "2026-11-27",
        items: [validStockItem, { ...validStockItem, receivedQuantity: 12 }],
      }).success,
    ).toBe(false);
    expect(DailyStockUpdateSchema.parse({ date: "2026-11-28" })).toEqual({
      date: "2026-11-28",
    });
    expect(DailyStockUpdateSchema.safeParse({ items: [] }).success).toBe(false);
    expect(DailyStockUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe("DailySale Zod schemas", () => {
  it("accepts valid sale input and normalizes ObjectIds and decimal strings", () => {
    const result = DailySaleCreateSchema.parse({
      date: "2026-11-27",
      shopName: " ABC Shop ",
      items: [{ ...validSaleItem, productId: validProductId.toUpperCase(), sellingPrice: "0.1" }],
    });

    expect(result.shopName).toBe("ABC Shop");
    expect(result.items[0].productId).toBe(validProductId);
    expect(result.items[0].sellingPrice).toBe("0.10");
  });

  it("rejects duplicate products, empty items, invalid ObjectIds, and non-integer quantities", () => {
    expect(
      DailySaleCreateSchema.safeParse({
        date: "2026-11-27",
        shopName: "ABC Shop",
        items: [validSaleItem, { ...validSaleItem, quantity: 4 }],
      }).success,
    ).toBe(false);
    expect(
      DailySaleCreateSchema.safeParse({ date: "2026-11-27", shopName: "ABC Shop", items: [] }).success,
    ).toBe(false);
    expect(
      DailySaleCreateSchema.safeParse({
        date: "2026-11-27",
        shopName: "ABC Shop",
        items: [{ ...validSaleItem, productId: "not-an-object-id" }],
      }).success,
    ).toBe(false);
    expect(
      DailySaleCreateSchema.safeParse({
        date: "2026-11-27",
        shopName: "ABC Shop",
        items: [{ ...validSaleItem, quantity: -1 }],
      }).success,
    ).toBe(false);
  });

  it("rejects client-provided calculated totals and accepts valid partial updates", () => {
    expect(
      DailySaleCreateSchema.safeParse({
        date: "2026-11-27",
        shopName: "ABC Shop",
        items: [{ ...validSaleItem, lineTotal: "0.30" }],
        totalQuantity: 3,
        totalSalesAmount: "0.30",
      }).success,
    ).toBe(false);
    expect(DailySaleUpdateSchema.parse({ shopName: "New Shop" })).toEqual({
      shopName: "New Shop",
    });
    expect(DailySaleUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("validates ObjectId syntax and treats different products as separate lines", () => {
    expect(
      DailySaleCreateSchema.safeParse({
        date: "2026-11-27",
        shopName: "ABC Shop",
        items: [validSaleItem, { ...validSaleItem, productId: secondProductId }],
      }).success,
    ).toBe(true);
  });
});
