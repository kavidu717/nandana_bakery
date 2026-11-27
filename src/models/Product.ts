import mongoose, { InferSchemaType, Schema } from "mongoose";
import { isValidMoneyDecimal } from "./model-utils";

const ProductSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required."],
      trim: true,
    },
    code: {
      type: String,
      required: [true, "Product code is required."],
      trim: true,
      uppercase: true,
    },
    unit: {
      type: String,
      required: [true, "Product unit is required."],
      trim: true,
    },
    defaultBuyingPrice: {
      type: Schema.Types.Decimal128,
      required: [true, "Default buying price is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Buying price must be non-negative with no more than two decimals.",
      },
    },
    defaultSellingPrice: {
      type: Schema.Types.Decimal128,
      required: [true, "Default selling price is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Selling price must be non-negative with no more than two decimals.",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "products",
    timestamps: true,
  },
);

ProductSchema.index({ code: 1 }, { unique: true, name: "product_code_unique" });
ProductSchema.index({ isActive: 1 }, { name: "product_active_lookup" });

export type ProductRecord = InferSchemaType<typeof ProductSchema>;

const Product =
  (mongoose.models.Product as mongoose.Model<ProductRecord> | undefined) ??
  mongoose.model<ProductRecord>("Product", ProductSchema, "products");

export default Product;
