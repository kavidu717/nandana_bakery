import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDailyStock, updateDailyStock } from "../../../../services/daily-stock.service";
import { DailyStockEditConflictError } from "../../../../lib/api/daily-stock-errors";
import { GET, PATCH } from "./route";

vi.mock("../../../../services/daily-stock.service", () => ({
  getDailyStock: vi.fn(),
  updateDailyStock: vi.fn(),
}));

const id = "507f1f77bcf86cd799439011";
const record = {
  id,
  date: "2026-11-27",
  items: [{ productId: id, productName: "Historical Fish Bun", receivedQuantity: 5, buyingPrice: "10.25" }],
  createdAt: "2026-11-27T09:00:00.000Z",
  updatedAt: "2026-11-27T09:30:00.000Z",
};
const context = (value = id) => ({ params: Promise.resolve({ id: value }) });

describe("Single daily stock API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("validates IDs and returns historical records", async () => {
    const invalid = await GET(new Request("http://localhost/api/daily-stock/bad"), context("bad"));
    expect(invalid.status).toBe(400);
    vi.mocked(getDailyStock).mockResolvedValue(record);
    const found = await GET(new Request(`http://localhost/api/daily-stock/${id}`), context());
    expect(found.status).toBe(200);
    expect((await found.json()).record).toEqual(record);
  });

  it("requires If-Match and uses it for a partial historical edit", async () => {
    const missingHeader = await PATCH(new Request(`http://localhost/api/daily-stock/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ date: "2026-11-28" }),
    }), context());
    expect(missingHeader.status).toBe(428);

    vi.mocked(updateDailyStock).mockResolvedValue(record);
    const response = await PATCH(new Request(`http://localhost/api/daily-stock/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${record.updatedAt}"` },
      body: JSON.stringify({ date: "2026-11-28" }),
    }), context());

    expect(response.status).toBe(200);
    expect(updateDailyStock).toHaveBeenCalledWith(id, new Date(record.updatedAt), { date: "2026-11-28" });
  });

  it("returns a conflict when an optimistic edit is stale", async () => {
    vi.mocked(updateDailyStock).mockRejectedValue(new DailyStockEditConflictError());
    const response = await PATCH(new Request(`http://localhost/api/daily-stock/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${record.updatedAt}"` },
      body: JSON.stringify({ date: "2026-11-28" }),
    }), context());

    expect(response.status).toBe(409);
  });
});
