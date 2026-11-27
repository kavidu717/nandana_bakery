import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import DailyStock from "../models/DailyStock";
import Product from "../models/Product";
import { connectToDatabase } from "../lib/db/mongodb";
import {
  DailyStockEditConflictError,
  DuplicateDailyStockDateError,
  InactiveStockProductError,
  DailyStockBelowSoldQuantityError,
} from "../lib/api/daily-stock-errors";
import { createDailyStock, updateDailyStock } from "./daily-stock.service";

const serializationMocks = vi.hoisted(() => ({ acquireDailyStockDocumentLock: vi.fn() }));
vi.mock("../lib/db/mongodb", () => ({ connectToDatabase: vi.fn() }));
vi.mock("../lib/db/daily-stock-serialization", () => serializationMocks);
vi.mock("../models/DailyStock", () => ({
  default: {
    exists: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
  },
}));
vi.mock("../models/DailySale", () => ({ default: { find: vi.fn() } }));
vi.mock("../models/Product", () => ({ default: { find: vi.fn() } }));

const id = "507f1f77bcf86cd799439011";
const date = "2026-11-27";
const timestamp = new Date("2026-11-27T09:00:00.000Z");

function stockRecord(overrides: Record<string, unknown> = {}) {
  return {
    _id: { toString: () => id },
    date,
    items: [{
      productId: { toString: () => id },
      productName: "Historical Fish Bun",
      receivedQuantity: 6,
      buyingPrice: { toString: () => "10.25" },
    }],
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

function queryResult<T>(value: T) {
  const query = {
    exec: vi.fn().mockResolvedValue(value),
    session: vi.fn(() => query),
    lean: vi.fn(() => query),
    then: (resolve: (result: T) => unknown) => Promise.resolve(value).then(resolve),
  };
  return query;
}

const fakeSession = {
  withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()),
  endSession: vi.fn(),
};

describe("Daily stock service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serializationMocks.acquireDailyStockDocumentLock.mockResolvedValue(true);
    fakeSession.withTransaction.mockImplementation(async (callback: () => Promise<void>) => callback());
    vi.spyOn(mongoose, "startSession").mockResolvedValue(fakeSession as never);
  });

  it("rejects a second record for the same date before creating it", async () => {
    vi.mocked(DailyStock.exists).mockResolvedValue({ _id: id } as never);

    await expect(createDailyStock({
      date,
      items: [{ productId: id, receivedQuantity: 6, buyingPrice: "10.25" }],
    })).rejects.toBeInstanceOf(DuplicateDailyStockDateError);

    expect(DailyStock.create).not.toHaveBeenCalled();
    expect(Product.find).not.toHaveBeenCalled();
  });

  it("maps a unique-index race to the same duplicate-date conflict", async () => {
    vi.mocked(DailyStock.exists).mockResolvedValue(null as never);
    vi.mocked(Product.find).mockReturnValue(queryResult([{
      _id: { toString: () => id },
      name: "Fish Bun",
    }]) as never);
    vi.mocked(DailyStock.create).mockRejectedValue({ code: 11000 });

    await expect(createDailyStock({
      date,
      items: [{ productId: id, receivedQuantity: 3, buyingPrice: "10.25" }],
    })).rejects.toBeInstanceOf(DuplicateDailyStockDateError);
  });

  it("snapshots active product names and stores only that date's received quantity", async () => {
    vi.mocked(DailyStock.exists).mockResolvedValue(null as never);
    vi.mocked(Product.find).mockReturnValue(queryResult([{
      _id: { toString: () => id },
      name: "Current Fish Bun",
    }]) as never);
    vi.mocked(DailyStock.create).mockResolvedValue(stockRecord({
      items: [{
        productId: { toString: () => id },
        productName: "Current Fish Bun",
        receivedQuantity: 3,
        buyingPrice: { toString: () => "10.25" },
      }],
    }) as never);

    const result = await createDailyStock({
      date,
      items: [{ productId: id, receivedQuantity: 3, buyingPrice: "10.25" }],
    });

    expect(connectToDatabase).toHaveBeenCalledOnce();
    expect(Product.find).toHaveBeenCalledWith({ _id: { $in: [id] }, isActive: true });
    const created = vi.mocked(DailyStock.create).mock.calls[0][0] as {
      date: string;
      items: { productName: string; receivedQuantity: number; buyingPrice: { toString(): string } }[];
    };
    expect(created.date).toBe(date);
    expect(created.items[0].productName).toBe("Current Fish Bun");
    expect(created.items[0].receivedQuantity).toBe(3);
    expect(created.items[0].buyingPrice.toString()).toBe("10.25");
    expect(result.items[0].receivedQuantity).toBe(3);
    expect(DailyStock.find).not.toHaveBeenCalled();
    expect(DailyStock.findOne).not.toHaveBeenCalled();
  });

  it("rejects an inactive product for a new stock line", async () => {
    vi.mocked(DailyStock.exists).mockResolvedValue(null as never);
    vi.mocked(Product.find).mockReturnValue(queryResult([]) as never);

    await expect(createDailyStock({
      date,
      items: [{ productId: id, receivedQuantity: 3, buyingPrice: "10.25" }],
    })).rejects.toBeInstanceOf(InactiveStockProductError);
  });

  it("keeps historical snapshots and applies If-Match atomically when editing", async () => {
    const current = stockRecord();
    const updated = stockRecord({ updatedAt: new Date("2026-11-27T09:30:00.000Z") });
    vi.mocked(DailyStock.findById).mockReturnValue(queryResult(current) as never);
    vi.mocked(DailyStock.exists).mockReturnValue(queryResult(null) as never);
    const DailySale = (await import("../models/DailySale")).default;
    vi.mocked(DailySale.find).mockReturnValue(queryResult([]) as never);
    vi.mocked(DailyStock.findOneAndUpdate).mockReturnValue(queryResult(updated) as never);

    await updateDailyStock(id, timestamp, {
      items: [{ productId: id, receivedQuantity: 8, buyingPrice: "11.00" }],
    });

    expect(Product.find).not.toHaveBeenCalled();
    expect(DailyStock.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: current._id, updatedAt: timestamp },
      { $set: expect.objectContaining({
        date,
        items: [expect.objectContaining({ productName: "Historical Fish Bun", receivedQuantity: 8 })],
      }) },
      { new: true, runValidators: true, session: fakeSession },
    );
    expect(serializationMocks.acquireDailyStockDocumentLock).toHaveBeenCalledWith(current._id, fakeSession);
    expect(updated.updatedAt).not.toEqual(timestamp); // stock edits still advance the user-visible edit timestamp
  });

  it("returns a conflict if the atomic timestamp filter no longer matches", async () => {
    const current = stockRecord();
    vi.mocked(DailyStock.findById).mockReturnValue(queryResult(current) as never);
    vi.mocked(DailyStock.exists).mockReturnValue(queryResult(null) as never);
    vi.mocked(DailyStock.findOneAndUpdate).mockReturnValue(queryResult(null) as never);

    await expect(updateDailyStock(id, timestamp, { date: "2026-11-28" }))
      .rejects.toBeInstanceOf(DailyStockEditConflictError);

    expect(DailyStock.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: current._id, updatedAt: timestamp },
      expect.anything(),
      expect.objectContaining({ session: fakeSession }),
    );
  });

  it("rejects stock reductions below same-date sales and does not update the stock", async () => {
    const current = stockRecord();
    vi.mocked(DailyStock.findById).mockReturnValue(queryResult(current) as never);
    vi.mocked(DailyStock.exists).mockReturnValue(queryResult(null) as never);
    const DailySale = (await import("../models/DailySale")).default;
    vi.mocked(DailySale.find).mockReturnValue(queryResult([{
      items: [{ productId: { toString: () => id }, quantity: 5 }],
    }]) as never);

    await expect(updateDailyStock(id, timestamp, {
      items: [{ productId: id, receivedQuantity: 4, buyingPrice: "10.25" }],
    })).rejects.toBeInstanceOf(DailyStockBelowSoldQuantityError);
    expect(DailyStock.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
