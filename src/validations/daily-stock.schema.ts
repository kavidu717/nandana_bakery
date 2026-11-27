import { z } from "zod";
import {
  businessDateSchema,
  hasChanges,
  moneyAmountSchema,
  nonEmptyStringSchema,
  objectIdSchema,
  positiveQuantitySchema,
  uniqueProductItems,
} from "./common.schema";

export const DailyStockItemSchema = z
  .object({
    productId: objectIdSchema,
    productName: nonEmptyStringSchema,
    receivedQuantity: positiveQuantitySchema,
    buyingPrice: moneyAmountSchema,
  })
  .strict();

const dailyStockItemsSchema = z
  .array(DailyStockItemSchema)
  .min(1, "Daily stock must contain at least one product.")
  .superRefine(uniqueProductItems);

const dailyStockShape = {
  date: businessDateSchema,
  items: dailyStockItemsSchema,
};

export const DailyStockCreateSchema = z.object(dailyStockShape).strict();

export const DailyStockUpdateSchema = z
  .object({
    date: businessDateSchema.optional(),
    items: dailyStockItemsSchema.optional(),
  })
  .strict()
  .refine(hasChanges, "Provide a date or stock items to update.");

export type DailyStockItemInput = z.infer<typeof DailyStockItemSchema>;
export type DailyStockCreateInput = z.infer<typeof DailyStockCreateSchema>;
export type DailyStockUpdateInput = z.infer<typeof DailyStockUpdateSchema>;
