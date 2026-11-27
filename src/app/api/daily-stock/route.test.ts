import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDailyStock, getDailyStockByDate, listDailyStockHistory } from "../../../services/daily-stock.service";
import { DuplicateDailyStockDateError } from "../../../lib/api/daily-stock-errors";
import { GET, POST } from "./route";

vi.mock("../../../services/daily-stock.service", () => ({
  createDailyStock: vi.fn(),
  getDailyStockByDate: vi.fn(),
  listDailyStockHistory: vi.fn(),
}));

const record = {
  id: "507f1f77bcf86cd799439011",
  date: "2026-11-27",
  items: [{ productId: "507f1f77bcf86cd799439012", productName: "Fish Bun", receivedQuantity: 5, buyingPrice: "10.25" }],
  createdAt: "2026-11-27T09:00:00.000Z",
  updatedAt: "2026-11-27T09:00:00.000Z",
};

describe("Daily stock collection API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns one date record or null when no record exists", async () => {
    vi.mocked(getDailyStockByDate).mockResolvedValueOnce(record).mockResolvedValueOnce(null);

    const found = await GET(new Request("http://localhost/api/daily-stock?date=2026-11-27"));
    const absent = await GET(new Request("http://localhost/api/daily-stock?date=2026-11-28"));

    expect(found.status).toBe(200);
    expect((await found.json()).record).toEqual(record);
    expect((await absent.json()).record).toBeNull();
  });

  it("rejects invalid dates and lists history with a bounded limit", async () => {
    const invalid = await GET(new Request("http://localhost/api/daily-stock?date=2026-02-29"));
    expect(invalid.status).toBe(400);
    vi.mocked(listDailyStockHistory).mockResolvedValue([record]);
    const history = await GET(new Request("http://localhost/api/daily-stock?limit=20"));
    expect(listDailyStockHistory).toHaveBeenCalledWith(20);
    expect(history.status).toBe(200);
  });

  it("creates a validated stock record and reports duplicate dates as conflicts", async () => {
    vi.mocked(createDailyStock).mockResolvedValueOnce(record).mockRejectedValueOnce(new DuplicateDailyStockDateError(record.date));
    const body = { date: record.date, items: [{ productId: "507f1f77bcf86cd799439012", receivedQuantity: 5, buyingPrice: "10.25" }] };
    const request = () => new Request("http://localhost/api/daily-stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const created = await POST(request());
    const duplicate = await POST(request());
    expect(created.status).toBe(201);
    expect(duplicate.status).toBe(409);
  });

  it("rejects duplicate product lines before calling the service", async () => {
    const item = { productId: "507f1f77bcf86cd799439012", receivedQuantity: 5, buyingPrice: "10.25" };
    const response = await POST(new Request("http://localhost/api/daily-stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: record.date, items: [item, item] }),
    }));

    expect(response.status).toBe(400);
    expect(createDailyStock).not.toHaveBeenCalled();
  });
});
