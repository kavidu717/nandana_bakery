import { beforeEach, describe, expect, it, vi } from "vitest";
import DailyStock from "../../models/DailyStock";
import { acquireDailyStockDateLock, acquireDailyStockDateLocks, acquireDailyStockDocumentLock } from "./daily-stock-serialization";

vi.mock("../../models/DailyStock", () => ({ default: { collection: { updateOne: vi.fn() } } }));

describe("DailyStock transaction serialization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("performs a real version-key write using the caller's transaction session", async () => {
    vi.mocked(DailyStock.collection.updateOne).mockResolvedValue({ matchedCount: 1 } as never);
    const session = { id: "transaction-session" } as never;
    expect(await acquireDailyStockDateLock("2026-11-27", session)).toBe(true);
    expect(DailyStock.collection.updateOne).toHaveBeenCalledWith(
      { date: "2026-11-27" },
      { $inc: { __v: 1 } },
      { session },
    );
  });

  it("reports a missing lock document and can lock an existing stock record by id", async () => {
    vi.mocked(DailyStock.collection.updateOne).mockResolvedValueOnce({ matchedCount: 0 } as never).mockResolvedValueOnce({ matchedCount: 1 } as never);
    const session = {} as never;
    expect(await acquireDailyStockDateLock("2026-11-27", session)).toBe(false);
    const id = { toString: () => "stock-id" } as never;
    expect(await acquireDailyStockDocumentLock(id, session)).toBe(true);
    expect(DailyStock.collection.updateOne).toHaveBeenLastCalledWith({ _id: id }, { $inc: { __v: 1 } }, { session });
  });

  it("locks affected dates in deterministic order", async () => {
    vi.mocked(DailyStock.collection.updateOne).mockResolvedValue({ matchedCount: 1 } as never);
    await acquireDailyStockDateLocks(["2026-11-28", "2026-11-27", "2026-11-28"], {} as never);
    expect(vi.mocked(DailyStock.collection.updateOne).mock.calls.map(([filter]) => filter)).toEqual([
      { date: "2026-11-27" },
      { date: "2026-11-28" },
    ]);
  });
});
