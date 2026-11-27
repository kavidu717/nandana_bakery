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

export const DailySaleItemSchema = z
  .object({
    productId: objectIdSchema,
    productName: nonEmptyStringSchema,
    quantity: positiveQuantitySchema,
    buyingPrice: moneyAmountSchema,
    sellingPrice: moneyAmountSchema,
  })
  .strict();

const dailySaleItemsSchema = z
  .array(DailySaleItemSchema)
  .min(1, "A sale must contain at least one product.")
  .superRefine(uniqueProductItems);

const dailySaleShape = {
  date: businessDateSchema,
  shopName: nonEmptyStringSchema,
  items: dailySaleItemsSchema,
};

// lineTotal and document totals are deliberately excluded from client input.
export const DailySaleCreateSchema = z.object(dailySaleShape).strict();

export const DailySaleUpdateSchema = z
  .object({
    date: businessDateSchema.optional(),
    shopName: nonEmptyStringSchema.optional(),
    items: dailySaleItemsSchema.optional(),
  })
  .strict()
  .refine(hasChanges, "Provide at least one sales field to update.");

export type DailySaleItemInput = z.infer<typeof DailySaleItemSchema>;
export type DailySaleCreateInput = z.infer<typeof DailySaleCreateSchema>;
export type DailySaleUpdateInput = z.infer<typeof DailySaleUpdateSchema>;
