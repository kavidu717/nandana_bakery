import mongoose, { InferSchemaType, Schema } from "mongoose";
import {
  hasUniqueProductIds,
  isValidBusinessDate,
  isValidMoneyDecimal,
} from "./model-utils";

const DailyStockItemSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "A product reference is required."],
    },
    productName: {
      type: String,
      required: [true, "Product name snapshot is required."],
      trim: true,
    },
    receivedQuantity: {
      type: Number,
      required: [true, "Received quantity is required."],
      validate: {
        validator: (value: number) => Number.isSafeInteger(value) && value > 0,
        message: "Received quantity must be a positive safe integer.",
      },
    },
    buyingPrice: {
      type: Schema.Types.Decimal128,
      required: [true, "Buying price snapshot is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Buying price must be non-negative with no more than two decimals.",
      },
    },
  },
  { _id: false },
);

const DailyStockSchema = new Schema(
  {
    date: {
      type: String,
      required: [true, "Business date is required."],
      validate: {
        validator: isValidBusinessDate,
        message: "Date must be a real calendar date in YYYY-MM-DD format.",
      },
    },
    items: {
      type: [DailyStockItemSchema],
      required: [true, "At least one stock item is required."],
      default: undefined,
      validate: [
        {
          validator: (items: unknown) => Array.isArray(items) && items.length > 0,
          message: "Daily stock must contain at least one product.",
        },
        {
          validator: hasUniqueProductIds,
          message: "A product can appear only once in a daily stock record.",
        },
      ],
    },
  },
  {
    collection: "dailystocks",
    timestamps: true,
  },
);

DailyStockSchema.index(
  { date: 1 },
  { unique: true, name: "daily_stock_date_unique" },
);

export type DailyStockRecord = InferSchemaType<typeof DailyStockSchema>;

const DailyStock =
  (mongoose.models.DailyStock as mongoose.Model<DailyStockRecord> | undefined) ??
  mongoose.model<DailyStockRecord>("DailyStock", DailyStockSchema, "dailystocks");

export default DailyStock;
