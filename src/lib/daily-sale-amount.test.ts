import { describe, expect, it } from "vitest";
import { calculateDailySaleAmounts, summarizeDailySalesForDate } from "./daily-sale-amount";

describe("daily sale safe amount calculations", () => {
  it("calculates buying cost, sales amount, and gross profit for each line and visit", () => {
    const result = calculateDailySaleAmounts([
      { quantity: 2, buyingPrice: "10.25", sellingPrice: "15.75" },
      { quantity: 3, buyingPrice: "4.10", sellingPrice: "6.00" },
    ]);

    expect(result.lines).toEqual([
      { buyingCostMinorUnits: 2050, salesAmountMinorUnits: 3150, grossProfitMinorUnits: BigInt(1100) },
      { buyingCostMinorUnits: 1230, salesAmountMinorUnits: 1800, grossProfitMinorUnits: BigInt(570) },
    ]);
    expect(result.totalBuyingCostMinorUnits).toBe(3280);
    expect(result.totalSalesAmountMinorUnits).toBe(4950);
    expect(result.totalGrossProfitMinorUnits).toBe(BigInt(1670));
  });

  it("supports a negative gross profit without floating-point arithmetic", () => {
    const result = calculateDailySaleAmounts([{ quantity: 3, buyingPrice: "10.10", sellingPrice: "9.99" }]);
    expect(result.lines[0]?.grossProfitMinorUnits).toBe(BigInt(-33));
    expect(result.totalGrossProfitMinorUnits).toBe(BigInt(-33));
  });

  it("returns unavailable totals for invalid input or unsafe totals", () => {
    expect(calculateDailySaleAmounts([{ quantity: "", buyingPrice: "1.00", sellingPrice: "2.00" }]).totalSalesAmountMinorUnits).toBeNull();
    expect(calculateDailySaleAmounts([{ quantity: 1, buyingPrice: "1.001", sellingPrice: "2.00" }]).totalBuyingCostMinorUnits).toBeNull();
    expect(calculateDailySaleAmounts([{ quantity: Number.MAX_SAFE_INTEGER, buyingPrice: "1.00", sellingPrice: "1.00" }]).totalSalesAmountMinorUnits).toBeNull();
  });

  it("summarizes all same-date visits separately and excludes other dates", () => {
    const summary = summarizeDailySalesForDate("2026-11-27", [
      { date: "2026-11-27", totalQuantity: 2, items: [{ quantity: 2, buyingPrice: "10.00", sellingPrice: "15.00" }] },
      { date: "2026-11-27", totalQuantity: 3, items: [{ quantity: 3, buyingPrice: "4.00", sellingPrice: "6.00" }] },
      { date: "2026-11-28", totalQuantity: 100, items: [{ quantity: 100, buyingPrice: "99.00", sellingPrice: "199.00" }] },
    ]);

    expect(summary).toEqual({
      totalVisits: 2,
      totalQuantity: 5,
      totalBuyingCostMinorUnits: 3200,
      totalSalesAmountMinorUnits: 4800,
      totalGrossProfitMinorUnits: BigInt(1600),
    });
  });

  it("returns zero totals for a selected date with no visits", () => {
    expect(summarizeDailySalesForDate("2026-11-27", [])).toEqual({
      totalVisits: 0,
      totalQuantity: 0,
      totalBuyingCostMinorUnits: 0,
      totalSalesAmountMinorUnits: 0,
      totalGrossProfitMinorUnits: BigInt(0),
    });
  });
});
