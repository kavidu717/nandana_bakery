import mongoose, { Types, type ClientSession, type HydratedDocument } from "mongoose";
import DailyStock, { type DailyStockRecord } from "../models/DailyStock";
import DailySale from "../models/DailySale";
import Product from "../models/Product";
import { connectToDatabase } from "../lib/db/mongodb";
import {
  DailyStockEditConflictError,
  DailyStockNotFoundError,
  DuplicateDailyStockDateError,
  InactiveStockProductError,
  DailyStockBelowSoldQuantityError,
} from "../lib/api/daily-stock-errors";
import { acquireDailyStockDocumentLock } from "../lib/db/daily-stock-serialization";
import {
  DailyStockCreateSchema,
  DailyStockUpdateSchema,
  type DailyStockCreateInput,
} from "../validations/daily-stock.schema";
import type {
  DailyStockCommandInput,
  DailyStockUpdateCommandInput,
} from "../validations/daily-stock-command.schema";

type TimestampedDailyStock = HydratedDocument<DailyStockRecord> & {
  createdAt: Date;
  updatedAt: Date;
};

export type DailyStockView = {
  id: string;
  date: string;
  items: {
    productId: string;
    productName: string;
    receivedQuantity: number;
    buyingPrice: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

function toDailyStockView(record: HydratedDocument<DailyStockRecord>): DailyStockView {
  const timestamped = record as TimestampedDailyStock;
  return {
    id: record._id.toString(),
    date: record.date,
    items: record.items.map((item) => ({
      productId: item.productId.toString(),
      productName: item.productName,
      receivedQuantity: item.receivedQuantity,
      buyingPrice: item.buyingPrice.toString(),
    })),
    createdAt: timestamped.createdAt.toISOString(),
    updatedAt: timestamped.updatedAt.toISOString(),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function toStoredItems(input: DailyStockCreateInput["items"]) {
  return input.map((item) => ({
    productId: new Types.ObjectId(item.productId),
    productName: item.productName,
    receivedQuantity: item.receivedQuantity,
    buyingPrice: Types.Decimal128.fromString(item.buyingPrice),
  }));
}

async function snapshotNewProductNames(
  items: DailyStockCommandInput["items"],
  historicalNames: Map<string, string> = new Map(),
  session?: ClientSession,
) {
  const newProductIds = [...new Set(
    items.map((item) => item.productId).filter((id) => !historicalNames.has(id)),
  )];
  const activeQuery = newProductIds.length
    ? Product.find({ _id: { $in: newProductIds }, isActive: true })
    : null;
  const activeProducts = activeQuery
    ? await (session ? activeQuery.session(session) : activeQuery).exec()
    : [];
  const activeNames = new Map(activeProducts.map((product) => [product._id.toString(), product.name]));

  if (activeNames.size !== newProductIds.length) throw new InactiveStockProductError();

  return items.map((item) => ({
    ...item,
    productName: historicalNames.get(item.productId) ?? activeNames.get(item.productId)!,
  }));
}

async function listSoldQuantities(date: string, session: ClientSession): Promise<Map<string, bigint>> {
  const records = await DailySale.find({ date }, { items: 1 }).session(session).lean().exec();
  const sold = new Map<string, bigint>();
  for (const record of records) {
    for (const item of record.items ?? []) {
      const productId = item.productId.toString();
      sold.set(productId, (sold.get(productId) ?? BigInt(0)) + BigInt(item.quantity));
    }
  }
  return sold;
}

function assertStockCoversSales(
  items: readonly { productId: string; receivedQuantity: number }[],
  sold: ReadonlyMap<string, bigint>,
): void {
  const received = new Map(items.map((item) => [item.productId, BigInt(item.receivedQuantity)]));
  for (const [productId, soldQuantity] of sold) {
    if ((received.get(productId) ?? BigInt(0)) < soldQuantity) {
      throw new DailyStockBelowSoldQuantityError();
    }
  }
}

function mapDuplicateDate(error: unknown, date: string): never {
  if (isDuplicateKeyError(error)) throw new DuplicateDailyStockDateError(date);
  throw error;
}

export async function getDailyStockByDate(date: string): Promise<DailyStockView | null> {
  await connectToDatabase();
  const record = await DailyStock.findOne({ date }).exec();
  return record ? toDailyStockView(record) : null;
}

export async function listDailyStockHistory(limit = 100): Promise<DailyStockView[]> {
  await connectToDatabase();
  const records = await DailyStock.find({}).sort({ date: -1 }).limit(limit).exec();
  return records.map(toDailyStockView);
}

export async function getDailyStock(id: string): Promise<DailyStockView> {
  await connectToDatabase();
  const record = await DailyStock.findById(id).exec();
  if (!record) throw new DailyStockNotFoundError();
  return toDailyStockView(record);
}

export async function createDailyStock(input: DailyStockCommandInput): Promise<DailyStockView> {
  await connectToDatabase();

  if (await DailyStock.exists({ date: input.date })) {
    throw new DuplicateDailyStockDateError(input.date);
  }

  const itemsWithNames = await snapshotNewProductNames(input.items);
  const validated = DailyStockCreateSchema.parse({ date: input.date, items: itemsWithNames });

  try {
    const record = await DailyStock.create({ date: validated.date, items: toStoredItems(validated.items) });
    return toDailyStockView(record);
  } catch (error) {
    mapDuplicateDate(error, input.date);
  }
}

export async function updateDailyStock(
  id: string,
  expectedUpdatedAt: Date,
  input: DailyStockUpdateCommandInput,
): Promise<DailyStockView> {
  await connectToDatabase();
  const session = await mongoose.startSession();
  let result: DailyStockView | null = null;
  try {
    await session.withTransaction(async () => {
      result = null;
      const current = await DailyStock.findById(id).session(session).exec();
      if (!current) throw new DailyStockNotFoundError();
      if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
        throw new DailyStockEditConflictError();
      }
      if (!(await acquireDailyStockDocumentLock(current._id, session))) {
        throw new DailyStockNotFoundError();
      }

      const historicalNames = new Map(current.items.map((item) => [item.productId.toString(), item.productName]));
      const commandItems = input.items ?? current.items.map((item) => ({
        productId: item.productId.toString(),
        receivedQuantity: item.receivedQuantity,
        buyingPrice: item.buyingPrice.toString(),
      }));
      const itemsWithNames = await snapshotNewProductNames(commandItems, historicalNames, session);
      const date = input.date ?? current.date;
      const validated = DailyStockUpdateSchema.parse({ date, items: itemsWithNames });
      const validatedItems = validated.items ?? [];

      if (await DailyStock.exists({ date, _id: { $ne: current._id } }).session(session)) {
        throw new DuplicateDailyStockDateError(date);
      }

      const oldDateSales = await listSoldQuantities(current.date, session);
      if (date !== current.date && oldDateSales.size > 0) {
        throw new DailyStockBelowSoldQuantityError();
      }
      const targetDateSales = date === current.date ? oldDateSales : await listSoldQuantities(date, session);
      assertStockCoversSales(validatedItems, targetDateSales);

      const updated = await DailyStock.findOneAndUpdate(
        { _id: current._id, updatedAt: expectedUpdatedAt },
        { $set: { date: validated.date, items: toStoredItems(validatedItems) } },
        { new: true, runValidators: true, session },
      ).exec();

      if (!updated) throw new DailyStockEditConflictError();
      result = toDailyStockView(updated);
    }, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  } catch (error) {
    if (error instanceof DailyStockNotFoundError || error instanceof DailyStockEditConflictError) throw error;
    mapDuplicateDate(error, input.date ?? "");
  } finally {
    await session.endSession();
  }

  if (!result) throw new DailyStockEditConflictError();
  return result;
}
