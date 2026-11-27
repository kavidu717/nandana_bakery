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

export const DailySaleCommandItemSchema = z.object({
  productId: objectIdSchema,
  quantity: positiveQuantitySchema,
  buyingPrice: moneyAmountSchema,
  sellingPrice: moneyAmountSchema,
}).strict();

const commandItemsSchema = z.array(DailySaleCommandItemSchema)
  .min(1, "A sale must contain at least one product.")
  .superRefine(uniqueProductItems);

export const DailySaleCommandSchema = z.object({
  date: businessDateSchema,
  shopName: nonEmptyStringSchema,
  items: commandItemsSchema,
}).strict();

export const DailySaleUpdateCommandSchema = z.object({
  date: businessDateSchema.optional(),
  shopName: nonEmptyStringSchema.optional(),
  items: commandItemsSchema.optional(),
}).strict().refine(hasChanges, "Provide at least one sales field to update.");

export type DailySaleCommandInput = z.infer<typeof DailySaleCommandSchema>;
export type DailySaleUpdateCommandInput = z.infer<typeof DailySaleUpdateCommandSchema>;
