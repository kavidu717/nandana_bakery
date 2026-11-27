import { calculateLineTotalMinorUnits, parseMoneyToMinorUnits, sumMinorUnits } from "./money";

export type SaleAmountInput = { quantity: string | number; buyingPrice: string; sellingPrice: string };
export type SaleLineAmounts = {
  buyingCostMinorUnits: number;
  salesAmountMinorUnits: number;
  grossProfitMinorUnits: bigint;
};
export type DailySaleAmounts = {
  lines: (SaleLineAmounts | null)[];
  totalBuyingCostMinorUnits: number | null;
  totalSalesAmountMinorUnits: number | null;
  totalGrossProfitMinorUnits: bigint | null;
};

export type DailySaleDateSummary = {
  totalVisits: number;
  totalQuantity: number | null;
  totalBuyingCostMinorUnits: number | null;
  totalSalesAmountMinorUnits: number | null;
  totalGrossProfitMinorUnits: bigint | null;
};

export type DatedSaleAmountInput = {
  date: string;
  totalQuantity: number;
  items: readonly SaleAmountInput[];
};

/** Derive all sale amounts in integer minor units from the saved/input price snapshots. */
export function calculateDailySaleAmounts(items: readonly SaleAmountInput[]): DailySaleAmounts {
  const lines = items.map((item): SaleLineAmounts | null => {
    const quantity = typeof item.quantity === "number" ? item.quantity : Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0) return null;
    try {
      const buyingCostMinorUnits = calculateLineTotalMinorUnits(quantity, parseMoneyToMinorUnits(item.buyingPrice));
      const salesAmountMinorUnits = calculateLineTotalMinorUnits(quantity, parseMoneyToMinorUnits(item.sellingPrice));
      return {
        buyingCostMinorUnits,
        salesAmountMinorUnits,
        grossProfitMinorUnits: BigInt(salesAmountMinorUnits) - BigInt(buyingCostMinorUnits),
      };
    } catch {
      return null;
    }
  });

  if (lines.some((line) => line === null)) {
    return { lines, totalBuyingCostMinorUnits: null, totalSalesAmountMinorUnits: null, totalGrossProfitMinorUnits: null };
  }

  try {
    const validLines = lines as SaleLineAmounts[];
    const totalBuyingCostMinorUnits = sumMinorUnits(validLines.map((line) => line.buyingCostMinorUnits));
    const totalSalesAmountMinorUnits = sumMinorUnits(validLines.map((line) => line.salesAmountMinorUnits));
    return {
      lines,
      totalBuyingCostMinorUnits,
      totalSalesAmountMinorUnits,
      totalGrossProfitMinorUnits: BigInt(totalSalesAmountMinorUnits) - BigInt(totalBuyingCostMinorUnits),
    };
  } catch {
    return { lines, totalBuyingCostMinorUnits: null, totalSalesAmountMinorUnits: null, totalGrossProfitMinorUnits: null };
  }
}

/** Summarize only visits for the selected date, retaining each visit as a count. */
export function summarizeDailySalesForDate(
  selectedDate: string,
  records: readonly DatedSaleAmountInput[],
): DailySaleDateSummary {
  const selectedRecords = records.filter((record) => record.date === selectedDate);
  let quantity = BigInt(0);
  const buyingCosts: number[] = [];
  const salesAmounts: number[] = [];
  let hasInvalidAmounts = false;

  for (const record of selectedRecords) {
    if (!Number.isSafeInteger(record.totalQuantity) || record.totalQuantity < 0) {
      return {
        totalVisits: selectedRecords.length,
        totalQuantity: null,
        totalBuyingCostMinorUnits: null,
        totalSalesAmountMinorUnits: null,
        totalGrossProfitMinorUnits: null,
      };
    }
    quantity += BigInt(record.totalQuantity);
    const amounts = calculateDailySaleAmounts(record.items);
    if (amounts.totalBuyingCostMinorUnits === null || amounts.totalSalesAmountMinorUnits === null) {
      hasInvalidAmounts = true;
    } else {
      buyingCosts.push(amounts.totalBuyingCostMinorUnits);
      salesAmounts.push(amounts.totalSalesAmountMinorUnits);
    }
  }

  if (quantity > BigInt(Number.MAX_SAFE_INTEGER)) {
    return {
      totalVisits: selectedRecords.length,
      totalQuantity: null,
      totalBuyingCostMinorUnits: null,
      totalSalesAmountMinorUnits: null,
      totalGrossProfitMinorUnits: null,
    };
  }
  if (hasInvalidAmounts) {
    return {
      totalVisits: selectedRecords.length,
      totalQuantity: Number(quantity),
      totalBuyingCostMinorUnits: null,
      totalSalesAmountMinorUnits: null,
      totalGrossProfitMinorUnits: null,
    };
  }

  try {
    const totalBuyingCostMinorUnits = sumMinorUnits(buyingCosts);
    const totalSalesAmountMinorUnits = sumMinorUnits(salesAmounts);
    return {
      totalVisits: selectedRecords.length,
      totalQuantity: Number(quantity),
      totalBuyingCostMinorUnits,
      totalSalesAmountMinorUnits,
      totalGrossProfitMinorUnits: BigInt(totalSalesAmountMinorUnits) - BigInt(totalBuyingCostMinorUnits),
    };
  } catch {
    return {
      totalVisits: selectedRecords.length,
      totalQuantity: Number(quantity),
      totalBuyingCostMinorUnits: null,
      totalSalesAmountMinorUnits: null,
      totalGrossProfitMinorUnits: null,
    };
  }
}
