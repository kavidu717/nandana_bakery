import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import DailySale from "../models/DailySale";
import DailyStock from "../models/DailyStock";
import Product from "../models/Product";
import { connectToDatabase } from "../lib/db/mongodb";
import { DailySaleEditConflictError, DailySaleInsufficientStockError } from "../lib/api/daily-sale-errors";
import { createDailySale, deleteDailySale, listDailySales, updateDailySale } from "./daily-sale.service";

const lockMocks = vi.hoisted(() => ({ acquireDailyStockDateLocks: vi.fn() }));
vi.mock("../lib/db/mongodb", () => ({ connectToDatabase: vi.fn() }));
vi.mock("../lib/db/daily-stock-serialization", () => lockMocks);

const productId = "507f1f77bcf86cd799439012";
const date = "2026-11-27";
const timestamp = new Date("2026-11-27T09:00:00.000Z");
const session = {
  withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()),
  endSession: vi.fn(),
};

function query<T>(value: T) {
  const result = {
    exec: vi.fn().mockResolvedValue(value),
    session: vi.fn(() => result),
    lean: vi.fn(() => result),
    sort: vi.fn(() => result),
    limit: vi.fn(() => result),
    then: (resolve: (value: T) => unknown) => Promise.resolve(value).then(resolve),
  };
  return result;
}

function saleRecord(overrides: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId("507f1f77bcf86cd799439013"),
    date,
    shopName: "Corner Shop",
    items: [{ productId: new Types.ObjectId(productId), quantity: 1 }],
    updatedAt: timestamp,
    ...overrides,
  };
}

describe("Daily sales service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    lockMocks.acquireDailyStockDateLocks.mockResolvedValue(true);
    session.withTransaction.mockImplementation(async (callback: () => Promise<void>) => callback());
    vi.spyOn(mongoose, "startSession").mockResolvedValue(session as never);
    vi.spyOn(DailyStock, "findOne").mockReturnValue(query({
      items: [{ productId: new Types.ObjectId(productId), productName: "Old stock name", receivedQuantity: 5 }],
    }) as never);
    vi.spyOn(DailySale, "find").mockReturnValue(query([]) as never);
    vi.spyOn(Product, "find").mockReturnValue(query([{
      _id: new Types.ObjectId(productId), name: "Current product name",
    }]) as never);
    vi.spyOn(DailySale.prototype, "save").mockImplementation(async function (this: typeof DailySale.prototype) {
      await this.validate();
      (this as unknown as { createdAt: Date; updatedAt: Date }).createdAt = timestamp;
      (this as unknown as { createdAt: Date; updatedAt: Date }).updatedAt = timestamp;
      return this;
    });
    vi.mocked(connectToDatabase).mockResolvedValue(mongoose);
  });

  it("checks same-date stock and returns server-calculated decimal totals and snapshots", async () => {
    const result = await createDailySale({
      date,
      shopName: "Corner Shop",
      items: [{ productId, quantity: 2, buyingPrice: "12.50", sellingPrice: "18.75" }],
    });

    expect(lockMocks.acquireDailyStockDateLocks).toHaveBeenCalledWith([date], session);
    expect(DailyStock.findOne).toHaveBeenCalledWith({ date });
    expect(result.items[0].productName).toBe("Current product name");
    expect(result.items[0].lineTotal).toBe("37.50");
    expect(result.totalSalesAmount).toBe("37.50");
    expect(result.totalQuantity).toBe(2);
  });

  it("aggregates earlier visits for that same date and rejects overselling", async () => {
    vi.spyOn(DailySale, "find").mockReturnValue(query([{
      items: [{ productId: new Types.ObjectId(productId), quantity: 4 }],
    }]) as never);
    await expect(createDailySale({
      date,
      shopName: "Another visit",
      items: [{ productId, quantity: 2, buyingPrice: "12.50", sellingPrice: "18.75" }],
    })).rejects.toBeInstanceOf(DailySaleInsufficientStockError);
    expect(DailySale.prototype.save).not.toHaveBeenCalled();
    expect(DailySale.find).toHaveBeenCalledWith({ date }, { items: 1 });
  });

  it("allows two separate visits with the same shop and date", async () => {
    await createDailySale({ date, shopName: "Corner Shop", items: [{ productId, quantity: 1, buyingPrice: "12.50", sellingPrice: "18.75" }] });
    await createDailySale({ date, shopName: "Corner Shop", items: [{ productId, quantity: 1, buyingPrice: "12.50", sellingPrice: "18.75" }] });
    expect(DailySale.prototype.save).toHaveBeenCalledTimes(2);
  });

  it("returns every visit for a selected date without applying the general-history limit", async () => {
    const visit = (id: number) => ({
      _id: new Types.ObjectId(id.toString(16).padStart(24, "0")),
      date,
      shopName: "Corner Shop",
      items: [{
        productId: new Types.ObjectId(productId), productName: "Fish Bun", quantity: 1,
        buyingPrice: Types.Decimal128.fromString("10.00"), sellingPrice: Types.Decimal128.fromString("15.00"),
        lineTotal: Types.Decimal128.fromString("15.00"),
      }],
      totalQuantity: 1,
      totalSalesAmount: Types.Decimal128.fromString("15.00"),
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    const queryResult = query(Array.from({ length: 125 }, (_, index) => visit(index + 1)));
    vi.spyOn(DailySale, "find").mockReturnValue(queryResult as never);

    const records = await listDailySales({ date, limit: 100 });

    expect(DailySale.find).toHaveBeenCalledWith({ date });
    expect(queryResult.sort).toHaveBeenCalledWith({ date: -1, createdAt: -1 });
    expect(queryResult.limit).not.toHaveBeenCalled();
    expect(records).toHaveLength(125);
    expect(records.every((record) => record.shopName === "Corner Shop" && record.date === date)).toBe(true);
  });

  it("retains the bounded limit for unfiltered history", async () => {
    const queryResult = query([]);
    vi.spyOn(DailySale, "find").mockReturnValue(queryResult as never);
    await listDailySales({ limit: 20 });
    expect(queryResult.limit).toHaveBeenCalledWith(20);
  });

  it("excludes the current visit when checking an edit and uses updatedAt atomically", async () => {
    const current = {
      _id: new Types.ObjectId("507f1f77bcf86cd799439013"),
      date,
      shopName: "Corner Shop",
      items: [{
        productId: new Types.ObjectId(productId), productName: "Historical product name", quantity: 2,
        buyingPrice: Types.Decimal128.fromString("12.50"), sellingPrice: Types.Decimal128.fromString("18.75"),
      }],
      updatedAt: timestamp,
    };
    const updated = {
      ...current,
      shopName: "Renamed Shop",
      totalQuantity: 2,
      totalSalesAmount: Types.Decimal128.fromString("37.50"),
      createdAt: timestamp,
      updatedAt: new Date("2026-11-27T10:00:00.000Z"),
      items: [{ ...current.items[0], lineTotal: Types.Decimal128.fromString("37.50") }],
    };
    vi.spyOn(DailySale, "findById").mockReturnValue(query(current) as never);
    vi.spyOn(DailySale, "find").mockReturnValue(query([{ items: [{ productId: new Types.ObjectId(productId), quantity: 1 }] }]) as never);
    vi.spyOn(DailySale, "findOneAndUpdate").mockReturnValue(query(updated) as never);

    const result = await updateDailySale(current._id.toString(), timestamp, { shopName: "Renamed Shop" });
    expect(DailySale.find).toHaveBeenCalledWith({ date, _id: { $ne: current._id } }, { items: 1 });
    expect(DailySale.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: current._id, updatedAt: timestamp },
      { $set: expect.objectContaining({ shopName: "Renamed Shop", totalSalesAmount: expect.anything() }) },
      expect.objectContaining({ session }),
    );
    expect(result.items[0].productName).toBe("Historical product name");
  });

  it("rejects a sale edit with a stale updatedAt value", async () => {
    const current = saleRecord({ updatedAt: new Date("2026-11-27T09:30:00.000Z") });
    vi.spyOn(DailySale, "findById").mockReturnValue(query(current) as never);
    await expect(updateDailySale(current._id.toString(), timestamp, { shopName: "Other shop" }))
      .rejects.toBeInstanceOf(DailySaleEditConflictError);
    expect(lockMocks.acquireDailyStockDateLocks).not.toHaveBeenCalled();
  });

  it("locks the date before deleting so the next availability check sees released stock", async () => {
    const existing = saleRecord();
    vi.spyOn(DailySale, "findById").mockReturnValue(query(existing) as never);
    vi.spyOn(DailySale, "deleteOne").mockReturnValue(query({ deletedCount: 1 }) as never);
    await deleteDailySale(existing._id.toString(), timestamp);
    expect(lockMocks.acquireDailyStockDateLocks).toHaveBeenCalledWith([date], session);
    expect(DailySale.deleteOne).toHaveBeenCalledWith({ _id: existing._id, updatedAt: timestamp }, { session });
  });
});
