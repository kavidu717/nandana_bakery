import { Types } from "mongoose";
import { isBusinessDate } from "../lib/business-date";
import { minorUnitsToDecimalString, parseMoneyToMinorUnits } from "../lib/money";

export function isValidMoneyDecimal(value: unknown): boolean {
  if (value === null || value === undefined) return false;

  try {
    parseMoneyToMinorUnits(String(value));
    return true;
  } catch {
    return false;
  }
}

export function toDecimal128FromMinorUnits(minorUnits: number): Types.Decimal128 {
  return Types.Decimal128.fromString(minorUnitsToDecimalString(minorUnits));
}

export function hasUniqueProductIds(items: unknown): boolean {
  if (!Array.isArray(items)) return false;

  const ids = items.map((item: { productId?: Types.ObjectId | null }) =>
    item.productId?.toString(),
  );
  return ids.every(Boolean) && new Set(ids).size === ids.length;
}

export function isValidBusinessDate(value: string): boolean {
  return isBusinessDate(value);
}
