import { describe, expect, it } from "vitest";
import {
  DailyStockCommandSchema,
  DailyStockUpdateCommandSchema,
} from "./daily-stock-command.schema";

const productId = "507f1f77bcf86cd799439011";
const item = { productId, receivedQuantity: 4, buyingPrice: "12.3" };

describe("DailyStock command schemas", () => {
  it("accepts date-only inputs and canonicalizes the buying price", () => {
    expect(DailyStockCommandSchema.parse({ date: "2026-11-27", items: [item] })).toEqual({
      date: "2026-11-27",
      items: [{ ...item, buyingPrice: "12.30" }],
    });
  });

  it("rejects invalid dates, duplicate products, empty items, and invalid money", () => {
    expect(DailyStockCommandSchema.safeParse({ date: "2026-02-29", items: [item] }).success).toBe(false);
    expect(DailyStockCommandSchema.safeParse({ date: "2026-11-27", items: [item, item] }).success).toBe(false);
    expect(DailyStockCommandSchema.safeParse({ date: "2026-11-27", items: [] }).success).toBe(false);
    expect(DailyStockCommandSchema.safeParse({ date: "2026-11-27", items: [{ ...item, buyingPrice: "1.234" }] }).success).toBe(false);
  });

  it("accepts partial edits but rejects an empty edit", () => {
    expect(DailyStockUpdateCommandSchema.parse({ date: "2026-11-28" })).toEqual({ date: "2026-11-28" });
    expect(DailyStockUpdateCommandSchema.safeParse({}).success).toBe(false);
  });
});
