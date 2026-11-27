import mongoose, { Types, type ClientSession, type HydratedDocument } from "mongoose";
import DailySale, { type DailySaleRecord } from "../models/DailySale";
import DailyStock from "../models/DailyStock";
import Product from "../models/Product";
import { connectToDatabase } from "../lib/db/mongodb";
import { acquireDailyStockDateLocks } from "../lib/db/daily-stock-serialization";
import {
  DailySaleEditConflictError,
  DailySaleInactiveProductError,
  DailySaleInsufficientStockError,
  DailySaleNotFoundError,
  DailySaleStockUnavailableError,
} from "../lib/api/daily-sale-errors";
import type { DailySaleCommandInput, DailySaleUpdateCommandInput } from "../validations/daily-sale-command.schema";

type TimestampedSale = HydratedDocument<DailySaleRecord> & { createdAt: Date; updatedAt: Date };
type SaleLineCommand = DailySaleCommandInput["items"][number];

export type DailySaleView = {
  id: string;
  date: string;
  shopName: string;
  items: { productId: string; productName: string; quantity: number; buyingPrice: string; sellingPrice: string; lineTotal: string }[];
  totalQuantity: number;
  totalSalesAmount: string;
  createdAt: string;
  updatedAt: string;
};

function toView(sale: HydratedDocument<DailySaleRecord>): DailySaleView {
  const timestamped = sale as TimestampedSale;
  return {
    id: sale._id.toString(),
    date: sale.date,
    shopName: sale.shopName,
    items: sale.items.map((item) => ({
      productId: item.productId.toString(),
      productName: item.productName,
      quantity: item.quantity,
      buyingPrice: item.buyingPrice.toString(),
      sellingPrice: item.sellingPrice.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
    totalQuantity: sale.totalQuantity,
    totalSalesAmount: sale.totalSalesAmount.toString(),
    createdAt: timestamped.createdAt.toISOString(),
    updatedAt: timestamped.updatedAt.toISOString(),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function soldQuantities(date: string, session: ClientSession, excludedSaleId?: Types.ObjectId) {
  const filter: Record<string, unknown> = { date };
  if (excludedSaleId) filter._id = { $ne: excludedSaleId };
  const records = await DailySale.find(filter, { items: 1 }).session(session).lean().exec();
  const totals = new Map<string, bigint>();
  for (const record of records) {
    for (const item of record.items ?? []) {
      const productId = item.productId.toString();
      totals.set(productId, (totals.get(productId) ?? BigInt(0)) + BigInt(item.quantity));
    }
  }
  return totals;
}

async function assertAvailable(
  date: string,
  items: readonly { productId: string | Types.ObjectId; productName: string; quantity: number }[],
  session: ClientSession,
  excludedSaleId?: Types.ObjectId,
) {
  const stock = await DailyStock.findOne({ date }).session(session).exec();
  if (!stock) throw new DailySaleStockUnavailableError();
  const sold = await soldQuantities(date, session, excludedSaleId);
  const received = new Map(stock.items.map((item) => [item.productId.toString(), BigInt(item.receivedQuantity)]));

  for (const item of items) {
    const receivedQuantity = received.get(item.productId.toString()) ?? BigInt(0);
    const alreadySold = sold.get(item.productId.toString()) ?? BigInt(0);
    if (alreadySold + BigInt(item.quantity) > receivedQuantity) {
      throw new DailySaleInsufficientStockError(item.productName);
    }
  }
}

async function snapshotLines(
  lines: readonly SaleLineCommand[],
  session: ClientSession,
  historicalNames: ReadonlyMap<string, string> = new Map(),
) {
  const newIds = [...new Set(lines.map((line) => line.productId).filter((id) => !historicalNames.has(id)))];
  const products = newIds.length
    ? await Product.find({ _id: { $in: newIds }, isActive: true }).session(session).exec()
    : [];
  const names = new Map(products.map((product) => [product._id.toString(), product.name]));
  if (names.size !== newIds.length) throw new DailySaleInactiveProductError();
  return lines.map((line) => ({
    productId: new Types.ObjectId(line.productId),
    productName: historicalNames.get(line.productId) ?? names.get(line.productId)!,
    quantity: line.quantity,
    buyingPrice: Types.Decimal128.fromString(line.buyingPrice),
    sellingPrice: Types.Decimal128.fromString(line.sellingPrice),
    lineTotal: Types.Decimal128.fromString("0.00"),
  }));
}

function draftSale(date: string, shopName: string, items: Awaited<ReturnType<typeof snapshotLines>>) {
  return new DailySale({ date, shopName, items });
}

export async function listDailySales(options: { date?: string; shopSearch?: string; limit?: number } = {}): Promise<DailySaleView[]> {
  await connectToDatabase();
  const filter: Record<string, unknown> = {};
  if (options.date) filter.date = options.date;
  const search = options.shopSearch?.trim();
  if (search) filter.shopName = new RegExp(escapeRegex(search), "i");
  const query = DailySale.find(filter).sort({ date: -1, createdAt: -1 });
  // A selected date is the complete unit of history requested by the UI. Do
  // not truncate visits for that date; keep the existing bound for all dates.
  if (!options.date) query.limit(options.limit ?? 100);
  const sales = await query.exec();
  return sales.map(toView);
}

export async function getDailySale(id: string): Promise<DailySaleView> {
  await connectToDatabase();
  const sale = await DailySale.findById(id).exec();
  if (!sale) throw new DailySaleNotFoundError();
  return toView(sale);
}

export async function createDailySale(input: DailySaleCommandInput): Promise<DailySaleView> {
  await connectToDatabase();
  const session = await mongoose.startSession();
  let result: DailySaleView | null = null;
  try {
    await session.withTransaction(async () => {
      result = null;
      if (!(await acquireDailyStockDateLocks([input.date], session))) throw new DailySaleStockUnavailableError();
      const items = await snapshotLines(input.items, session);
      await assertAvailable(input.date, items, session);
      const sale = draftSale(input.date, input.shopName, items);
      await sale.save({ session });
      result = toView(sale);
    }, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  } finally {
    await session.endSession();
  }
  if (!result) throw new DailySaleEditConflictError();
  return result;
}

export async function updateDailySale(
  id: string,
  expectedUpdatedAt: Date,
  input: DailySaleUpdateCommandInput,
): Promise<DailySaleView> {
  await connectToDatabase();
  const session = await mongoose.startSession();
  let result: DailySaleView | null = null;
  try {
    await session.withTransaction(async () => {
      result = null;
      const current = await DailySale.findById(id).session(session).exec();
      if (!current) throw new DailySaleNotFoundError();
      if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) throw new DailySaleEditConflictError();
      const date = input.date ?? current.date;
      if (!(await acquireDailyStockDateLocks([current.date, date], session))) throw new DailySaleStockUnavailableError();
      const historicalNames = new Map(current.items.map((item) => [item.productId.toString(), item.productName]));
      const lines: SaleLineCommand[] = input.items ?? current.items.map((item) => ({
        productId: item.productId.toString(),
        quantity: item.quantity,
        buyingPrice: item.buyingPrice.toString(),
        sellingPrice: item.sellingPrice.toString(),
      }));
      const items = await snapshotLines(lines, session, historicalNames);
      const shopName = input.shopName ?? current.shopName;
      await assertAvailable(date, items, session, current._id);

      const draft = draftSale(date, shopName, items);
      await draft.validate();
      const updated = await DailySale.findOneAndUpdate(
        { _id: current._id, updatedAt: expectedUpdatedAt },
        { $set: {
          date: draft.date,
          shopName: draft.shopName,
          items: draft.items,
          totalQuantity: draft.totalQuantity,
          totalSalesAmount: draft.totalSalesAmount,
        } },
        { new: true, runValidators: true, session },
      ).exec();
      if (!updated) throw new DailySaleEditConflictError();
      result = toView(updated);
    }, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  } finally {
    await session.endSession();
  }
  if (!result) throw new DailySaleEditConflictError();
  return result;
}

export async function deleteDailySale(id: string, expectedUpdatedAt: Date): Promise<void> {
  await connectToDatabase();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const current = await DailySale.findById(id).session(session).exec();
      if (!current) throw new DailySaleNotFoundError();
      if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) throw new DailySaleEditConflictError();
      if (!(await acquireDailyStockDateLocks([current.date], session))) throw new DailySaleStockUnavailableError();
      const deleted = await DailySale.deleteOne({ _id: current._id, updatedAt: expectedUpdatedAt }, { session }).exec();
      if (deleted.deletedCount !== 1) throw new DailySaleEditConflictError();
    }, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  } finally {
    await session.endSession();
  }
}
