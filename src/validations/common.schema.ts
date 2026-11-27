import { z } from "zod";
import { isBusinessDate } from "../lib/business-date";
import { minorUnitsToDecimalString, parseMoneyToMinorUnits } from "../lib/money";

export const objectIdSchema = z
  .string()
  .regex(/^[\da-fA-F]{24}$/, "Enter a valid MongoDB ObjectId.")
  .transform((value) => value.toLowerCase());

export const businessDateSchema = z
  .string()
  .refine(isBusinessDate, "Date must be a real calendar date in YYYY-MM-DD format.");

export const nonEmptyStringSchema = z
  .string()
  .trim()
  .min(1, "This field cannot be empty.");

/** Accept decimal text only, validate via integer cents, and return canonical rupee text. */
export const moneyAmountSchema = z.string().trim().transform((value, context) => {
  try {
    return minorUnitsToDecimalString(parseMoneyToMinorUnits(value));
  } catch {
    context.addIssue({
      code: "custom",
      message: "Enter a non-negative amount with no more than two decimal places.",
    });
    return z.NEVER;
  }
});

export const positiveQuantitySchema = z
  .number()
  .int("Quantity must be a whole number.")
  .positive("Quantity must be greater than zero.")
  .refine(Number.isSafeInteger, "Quantity is outside the supported range.");

export const uniqueProductItems = <T extends { productId: string }>(items: T[], context: z.RefinementCtx) => {
  const seen = new Set<string>();

  items.forEach((item, index) => {
    if (seen.has(item.productId)) {
      context.addIssue({
        code: "custom",
        path: [index, "productId"],
        message: "A product can appear only once in this document.",
      });
    }
    seen.add(item.productId);
  });
};

export const hasChanges = <T extends object>(value: T): boolean =>
  Object.values(value).some((field) => field !== undefined);
