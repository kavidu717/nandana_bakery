import { z } from "zod";
import {
  businessDateSchema,
  hasChanges,
  moneyAmountSchema,
  objectIdSchema,
  positiveQuantitySchema,
  uniqueProductItems,
} from "./common.schema";

/** Client input intentionally omits productName; the service snapshots it from Product. */
export const DailyStockCommandItemSchema = z.object({
  productId: objectIdSchema,
  receivedQuantity: positiveQuantitySchema,
  buyingPrice: moneyAmountSchema,
}).strict();

const commandItemsSchema = z.array(DailyStockCommandItemSchema)
  .min(1, "Daily stock must contain at least one product.")
  .superRefine(uniqueProductItems);

export const DailyStockCommandSchema = z.object({
  date: businessDateSchema,
  items: commandItemsSchema,
}).strict();

export const DailyStockUpdateCommandSchema = z.object({
  date: businessDateSchema.optional(),
  items: commandItemsSchema.optional(),
}).strict().refine(hasChanges, "Provide a date or stock items to update.");

export type DailyStockCommandInput = z.infer<typeof DailyStockCommandSchema>;
export type DailyStockUpdateCommandInput = z.infer<typeof DailyStockUpdateCommandSchema>;
