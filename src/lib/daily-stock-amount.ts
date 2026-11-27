import {
  calculateLineTotalMinorUnits,
  minorUnitsToDecimalString,
  parseMoneyToMinorUnits,
  sumMinorUnits,
} from "./money";

export type DailyStockAmountItem = {
  receivedQuantity: number | string;
  buyingPrice: string;
};

export type DailyStockAmountSummary = {
  lineAmountsMinorUnits: (number | null)[];
  totalMinorUnits: number | null;
};

/** Calculate stock amounts in integer minor units; invalid lines remain unavailable. */
export function calculateDailyStockAmounts(
  items: readonly DailyStockAmountItem[],
): DailyStockAmountSummary {
  const lineAmountsMinorUnits = items.map((item) => {
    try {
      const quantity = typeof item.receivedQuantity === "number"
        ? item.receivedQuantity
        : Number(item.receivedQuantity);
      const priceMinorUnits = parseMoneyToMinorUnits(item.buyingPrice);
      return calculateLineTotalMinorUnits(quantity, priceMinorUnits);
    } catch {
      return null;
    }
  });

  if (lineAmountsMinorUnits.some((amount) => amount === null)) {
    return { lineAmountsMinorUnits, totalMinorUnits: null };
  }

  try {
    return {
      lineAmountsMinorUnits,
      totalMinorUnits: sumMinorUnits(lineAmountsMinorUnits as number[]),
    };
  } catch {
    return { lineAmountsMinorUnits, totalMinorUnits: null };
  }
}

/** Format safe integer cents with grouping and exactly two decimal places. */
export function formatLkrMinorUnits(minorUnits: number): string {
  const [rupees, cents] = minorUnitsToDecimalString(minorUnits).split(".");
  const groupedRupees = rupees.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `LKR (Rs.) ${groupedRupees}.${cents}`;
}
