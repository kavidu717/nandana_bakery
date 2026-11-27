import mongoose, { InferSchemaType, Schema } from "mongoose";
import {
  calculateLineTotalMinorUnits,
  parseMoneyToMinorUnits,
  sumMinorUnits,
} from "../lib/money";
import {
  hasUniqueProductIds,
  isValidBusinessDate,
  isValidMoneyDecimal,
  toDecimal128FromMinorUnits,
} from "./model-utils";

const DailySaleItemSchema = new Schema(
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
    quantity: {
      type: Number,
      required: [true, "Sale quantity is required."],
      validate: {
        validator: (value: number) => Number.isSafeInteger(value) && value > 0,
        message: "Sale quantity must be a positive safe integer.",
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
    sellingPrice: {
      type: Schema.Types.Decimal128,
      required: [true, "Selling price snapshot is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Selling price must be non-negative with no more than two decimals.",
      },
    },
    lineTotal: {
      type: Schema.Types.Decimal128,
      required: [true, "Line total is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Line total must be non-negative with no more than two decimals.",
      },
    },
  },
  { _id: false },
);

const DailySaleSchema = new Schema(
  {
    date: {
      type: String,
      required: [true, "Business date is required."],
      validate: {
        validator: isValidBusinessDate,
        message: "Date must be a real calendar date in YYYY-MM-DD format.",
      },
    },
    shopName: {
      type: String,
      required: [true, "Shop name is required."],
      trim: true,
    },
    items: {
      type: [DailySaleItemSchema],
      required: [true, "At least one sale item is required."],
      default: undefined,
      validate: [
        {
          validator: (items: unknown) => Array.isArray(items) && items.length > 0,
          message: "A sale must contain at least one product.",
        },
        {
          validator: hasUniqueProductIds,
          message: "A product can appear only once in a sale document.",
        },
      ],
    },
    totalQuantity: {
      type: Number,
      required: [true, "Total quantity is required."],
      validate: {
        validator: (value: number) => Number.isSafeInteger(value) && value > 0,
        message: "Total quantity must be a positive safe integer.",
      },
    },
    totalSalesAmount: {
      type: Schema.Types.Decimal128,
      required: [true, "Total sales amount is required."],
      validate: {
        validator: isValidMoneyDecimal,
        message: "Total sales amount must be non-negative with no more than two decimals.",
      },
    },
  },
  {
    collection: "dailysales",
    timestamps: true,
  },
);

type DailySaleRecord = InferSchemaType<typeof DailySaleSchema>;

DailySaleSchema.pre("validate", function () {
  const sale = this as mongoose.HydratedDocument<DailySaleRecord>;
  const items = sale.items ?? [];
  if (items.length === 0) return;

  try {
    let totalQuantity = BigInt(0);
    const lineTotals: number[] = [];

    for (const item of items) {
      if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) return;

      const priceMinorUnits = parseMoneyToMinorUnits(item.sellingPrice.toString());
      const lineTotalMinorUnits = calculateLineTotalMinorUnits(
        item.quantity,
        priceMinorUnits,
      );

      item.lineTotal = toDecimal128FromMinorUnits(lineTotalMinorUnits);
      totalQuantity += BigInt(item.quantity);
      if (totalQuantity > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new RangeError("Total quantity exceeds the supported range.");
      }
      lineTotals.push(lineTotalMinorUnits);
    }

    sale.totalQuantity = Number(totalQuantity);
    sale.totalSalesAmount = toDecimal128FromMinorUnits(sumMinorUnits(lineTotals));
  } catch {
    sale.invalidate(
      "items",
      "Sale totals must be valid non-negative amounts with no more than two decimals.",
    );
  }
});

DailySaleSchema.index({ date: 1 }, { name: "daily_sale_date_lookup" });
DailySaleSchema.index(
  { date: 1, shopName: 1 },
  { name: "daily_sale_date_shop_lookup" },
);
DailySaleSchema.index(
  { "items.productId": 1 },
  { name: "daily_sale_product_lookup" },
);

export type { DailySaleRecord };

const DailySale =
  (mongoose.models.DailySale as mongoose.Model<DailySaleRecord> | undefined) ??
  mongoose.model<DailySaleRecord>("DailySale", DailySaleSchema, "dailysales");

export default DailySale;
