import { describe, expect, it } from "vitest";
import { DailySaleCommandSchema, DailySaleUpdateCommandSchema } from "./daily-sale-command.schema";

const id = "507f1f77bcf86cd799439011";
const valid = {
  date: "2026-11-27",
  shopName: "Corner Shop",
  items: [{ productId: id, quantity: 2, buyingPrice: "12.50", sellingPrice: "18.75" }],
};

describe("Daily sale command schemas", () => {
  it("accepts valid visit data and canonicalizes decimal inputs", () => {
    const parsed = DailySaleCommandSchema.parse(valid);
    expect(parsed.items[0].buyingPrice).toBe("12.50");
    expect(parsed.items[0].sellingPrice).toBe("18.75");
  });

  it("rejects invalid dates, ObjectIds, quantities, empty lines, and excess money precision", () => {
    expect(DailySaleCommandSchema.safeParse({ ...valid, date: "2026-02-29" }).success).toBe(false);
    expect(DailySaleCommandSchema.safeParse({ ...valid, items: [{ ...valid.items[0], productId: "bad" }] }).success).toBe(false);
    expect(DailySaleCommandSchema.safeParse({ ...valid, items: [{ ...valid.items[0], quantity: 0 }] }).success).toBe(false);
    expect(DailySaleCommandSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    expect(DailySaleCommandSchema.safeParse({ ...valid, items: [{ ...valid.items[0], sellingPrice: "1.001" }] }).success).toBe(false);
  });

  it("rejects repeated products and client-calculated fields", () => {
    expect(DailySaleCommandSchema.safeParse({ ...valid, items: [valid.items[0], valid.items[0]] }).success).toBe(false);
    expect(DailySaleCommandSchema.safeParse({ ...valid, totalSalesAmount: "1.00" }).success).toBe(false);
  });

  it("accepts safe partial edits and rejects empty edits", () => {
    expect(DailySaleUpdateCommandSchema.safeParse({ shopName: "New Name" }).success).toBe(true);
    expect(DailySaleUpdateCommandSchema.safeParse({}).success).toBe(false);
  });
});
