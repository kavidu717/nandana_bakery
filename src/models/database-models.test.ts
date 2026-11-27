import { afterEach, describe, expect, it } from "vitest";
import mongoose, { Types } from "mongoose";
import { connectToDatabase } from "../lib/db/mongodb";
import DailySale from "./DailySale";
import DailyStock from "./DailyStock";
import Product from "./Product";

const configuredUri = process.env.MONGODB_URI;

afterEach(() => {
  if (configuredUri === undefined) {
    delete process.env.MONGODB_URI;
  } else {
    process.env.MONGODB_URI = configuredUri;
  }
});

describe("MongoDB Atlas connection guard", () => {
  it("requires MONGODB_URI without opening a connection", async () => {
    delete process.env.MONGODB_URI;

    await expect(connectToDatabase()).rejects.toThrow("MONGODB_URI is not configured");
    expect(mongoose.connection.readyState).toBe(0);
  });

  it("rejects local MongoDB URIs", async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/nandana_bakery";

    await expect(connectToDatabase()).rejects.toThrow("Atlas SRV connection string");
    expect(mongoose.connection.readyState).toBe(0);
  });

  it("rejects SRV hosts that are not MongoDB Atlas hosts", async () => {
    process.env.MONGODB_URI = "mongodb+srv://user:password@cluster.example.com/nandana_bakery";

    await expect(connectToDatabase()).rejects.toThrow("Atlas .mongodb.net host");
    expect(mongoose.connection.readyState).toBe(0);
  });
});

describe("Product model", () => {
  it("normalizes product codes and defaults products to active", () => {
    const product = new Product({
      name: " Fish Bun ",
      code: "fb-01",
      unit: "pieces",
      defaultBuyingPrice: "0.10",
      defaultSellingPrice: "0.25",
    });

    expect(product.name).toBe("Fish Bun");
    expect(product.code).toBe("FB-01");
    expect(product.isActive).toBe(true);
  });

  it("declares a unique code index and an active lookup index", () => {
    const indexes = Product.schema.indexes();

    expect(indexes).toContainEqual([
      { code: 1 },
      expect.objectContaining({ unique: true, name: "product_code_unique" }),
    ]);
    expect(indexes).toContainEqual([
      { isActive: 1 },
      expect.objectContaining({ name: "product_active_lookup" }),
    ]);
  });

  it("rejects prices with more than two decimal places", async () => {
    const product = new Product({
      name: "Fish Bun",
      code: "FB-02",
      unit: "pieces",
      defaultBuyingPrice: "1.234",
      defaultSellingPrice: "2.00",
    });

    await expect(product.validate()).rejects.toMatchObject({ name: "ValidationError" });
  });
});

describe("DailyStock model", () => {
  const productId = new Types.ObjectId();

  it("stores a business date as a date-only string and snapshots the product", async () => {
    const stock = new DailyStock({
      date: "2026-11-27",
      items: [
        {
          productId,
          productName: "Fish Bun",
          receivedQuantity: 100,
          buyingPrice: "0.10",
        },
      ],
    });

    await expect(stock.validate()).resolves.toBeUndefined();
    expect(stock.date).toBe("2026-11-27");
    expect(stock.items[0].productName).toBe("Fish Bun");
    expect(stock.items[0].buyingPrice?.toString()).toBe("0.10");
  });

  it("rejects duplicate products and invalid calendar dates", async () => {
    const duplicateStock = new DailyStock({
      date: "2026-11-27",
      items: [
        { productId, productName: "Fish Bun", receivedQuantity: 1, buyingPrice: "0.10" },
        { productId, productName: "Fish Bun", receivedQuantity: 2, buyingPrice: "0.10" },
      ],
    });
    const invalidDateStock = new DailyStock({
      date: "2026-02-30",
      items: [
        {
          productId: new Types.ObjectId(),
          productName: "Fish Bun",
          receivedQuantity: 1,
          buyingPrice: "0.10",
        },
      ],
    });

    await expect(duplicateStock.validate()).rejects.toMatchObject({ name: "ValidationError" });
    await expect(invalidDateStock.validate()).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("declares the business date as unique", () => {
    expect(DailyStock.schema.indexes()).toContainEqual([
      { date: 1 },
      expect.objectContaining({ unique: true, name: "daily_stock_date_unique" }),
    ]);
  });
});

describe("DailySale model", () => {
  it("computes line and document totals with integer minor units", async () => {
    const sale = new DailySale({
      date: "2026-11-27",
      shopName: " ABC Shop ",
      items: [
        {
          productId: new Types.ObjectId(),
          productName: "Fish Bun",
          quantity: 3,
          buyingPrice: "0.04",
          sellingPrice: "0.10",
        },
      ],
      totalQuantity: 99,
      totalSalesAmount: "9.99",
    });

    await expect(sale.validate()).resolves.toBeUndefined();
    expect(sale.shopName).toBe("ABC Shop");
    expect(sale.items[0].lineTotal?.toString()).toBe("0.30");
    expect(sale.totalQuantity).toBe(3);
    expect(sale.totalSalesAmount?.toString()).toBe("0.30");
  });

  it("rejects duplicate product lines but allows repeated shop visits by index design", async () => {
    const productId = new Types.ObjectId();
    const duplicateSale = new DailySale({
      date: "2026-11-27",
      shopName: "ABC Shop",
      items: [
        { productId, productName: "Fish Bun", quantity: 1, buyingPrice: "0.04", sellingPrice: "0.10" },
        { productId, productName: "Fish Bun", quantity: 2, buyingPrice: "0.04", sellingPrice: "0.10" },
      ],
    });

    await expect(duplicateSale.validate()).rejects.toMatchObject({ name: "ValidationError" });
    expect(
      DailySale.schema.indexes().some(
        ([, options]) => (options as { unique?: boolean }).unique === true,
      ),
    ).toBe(false);
  });
});
