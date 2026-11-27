import { z } from "zod";
import {
  hasChanges,
  moneyAmountSchema,
  nonEmptyStringSchema,
} from "./common.schema";

const productCreateShape = {
  name: nonEmptyStringSchema,
  code: nonEmptyStringSchema.transform((value) => value.toUpperCase()),
  unit: nonEmptyStringSchema,
  defaultBuyingPrice: moneyAmountSchema,
  defaultSellingPrice: moneyAmountSchema,
  isActive: z.boolean().default(true),
};

export const ProductCreateSchema = z.object(productCreateShape).strict();

export const ProductUpdateSchema = z
  .object({
    name: productCreateShape.name.optional(),
    code: productCreateShape.code.optional(),
    unit: productCreateShape.unit.optional(),
    defaultBuyingPrice: productCreateShape.defaultBuyingPrice.optional(),
    defaultSellingPrice: productCreateShape.defaultSellingPrice.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasChanges, "Provide at least one product field to update.");

export type ProductCreateInput = z.infer<typeof ProductCreateSchema>;
export type ProductUpdateInput = z.infer<typeof ProductUpdateSchema>;
