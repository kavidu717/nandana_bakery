import { describe, expect, it } from "vitest";
import { calculateDailyStockAmounts, formatLkrMinorUnits } from "./daily-stock-amount";

describe("Daily Stock amount calculations", () => {
  it("calculates line amounts and the total using integer cents", () => {
    const result = calculateDailyStockAmounts([
      { receivedQuantity: 3, buyingPrice: "0.10" },
      { receivedQuantity: 2, buyingPrice: "12.34" },
    ]);

    expect(result.lineAmountsMinorUnits).toEqual([30, 2468]);
    expect(result.totalMinorUnits).toBe(2498);
    expect(formatLkrMinorUnits(result.totalMinorUnits!)).toBe("LKR (Rs.) 24.98");
  });

  it("uses the supplied saved buying-price snapshot", () => {
    const result = calculateDailyStockAmounts([
      { receivedQuantity: 4, buyingPrice: "12.15" },
    ]);

    expect(result.lineAmountsMinorUnits).toEqual([4860]);
    expect(result.totalMinorUnits).toBe(4860);
  });

  it("recalculates from the current item list when items change", () => {
    const withAddedItem = calculateDailyStockAmounts([
      { receivedQuantity: 1, buyingPrice: "1.00" },
      { receivedQuantity: 2, buyingPrice: "0.25" },
    ]);
    const afterRemoval = calculateDailyStockAmounts([
      { receivedQuantity: 2, buyingPrice: "0.25" },
    ]);

    expect(withAddedItem.totalMinorUnits).toBe(150);
    expect(afterRemoval.totalMinorUnits).toBe(50);
  });

  it("does not show a misleading total for invalid values or unsafe overflow", () => {
    expect(calculateDailyStockAmounts([
      { receivedQuantity: "", buyingPrice: "1.00" },
    ])).toEqual({ lineAmountsMinorUnits: [null], totalMinorUnits: null });
    expect(calculateDailyStockAmounts([
      { receivedQuantity: 1, buyingPrice: "1.234" },
    ]).totalMinorUnits).toBeNull();
    expect(calculateDailyStockAmounts([
      { receivedQuantity: Number.MAX_SAFE_INTEGER, buyingPrice: "1.00" },
    ]).totalMinorUnits).toBeNull();
  });

  it("formats grouped LKR amounts with two decimal places", () => {
    expect(formatLkrMinorUnits(123456789)).toBe("LKR (Rs.) 1,234,567.89");
    expect(formatLkrMinorUnits(5)).toBe("LKR (Rs.) 0.05");
  });
});
