import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDailySale, listDailySales } from "../../../services/daily-sale.service";
import { DailySaleInsufficientStockError } from "../../../lib/api/daily-sale-errors";
import { GET, POST } from "./route";

vi.mock("../../../services/daily-sale.service", () => ({ createDailySale: vi.fn(), listDailySales: vi.fn() }));
const record = { id: "507f1f77bcf86cd799439011", date: "2026-11-27", shopName: "Corner Shop", items: [], totalQuantity: 0, totalSalesAmount: "0.00", createdAt: "2026-11-27T09:00:00.000Z", updatedAt: "2026-11-27T09:00:00.000Z" };

describe("Daily sales collection API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("filters history by date and shop and rejects invalid query values", async () => {
    vi.mocked(listDailySales).mockResolvedValue([record]);
    const response = await GET(new Request("http://localhost/api/daily-sales?date=2026-11-27&shop=Corner&limit=5"));
    expect(response.status).toBe(200);
    expect(listDailySales).toHaveBeenCalledWith({ date: record.date, shopSearch: "Corner", limit: 5 });
    expect((await GET(new Request("http://localhost/api/daily-sales?date=2026-02-29"))).status).toBe(400);
  });

  it("returns all visits supplied for a selected date, including repeated shop visits", async () => {
    const records = Array.from({ length: 125 }, (_, index) => ({
      ...record,
      id: index.toString(16).padStart(24, "0"),
      shopName: "Corner Shop",
    }));
    vi.mocked(listDailySales).mockResolvedValue(records);
    const response = await GET(new Request("http://localhost/api/daily-sales?date=2026-11-27"));
    const body = await response.json() as { records: typeof records };
    expect(listDailySales).toHaveBeenCalledWith({ date: record.date, shopSearch: "", limit: 100 });
    expect(body.records).toHaveLength(125);
    expect(new Set(body.records.map((visit) => visit.id)).size).toBe(125);
  });

  it("creates a visit and returns stock conflicts as 409", async () => {
    vi.mocked(createDailySale).mockResolvedValueOnce(record).mockRejectedValueOnce(new DailySaleInsufficientStockError("Fish Bun"));
    const request = () => new Request("http://localhost/api/daily-sales", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: record.date, shopName: record.shopName, items: [{ productId: "507f1f77bcf86cd799439012", quantity: 1, buyingPrice: "10.00", sellingPrice: "15.00" }] }),
    });
    expect((await POST(request())).status).toBe(201);
    expect((await POST(request())).status).toBe(409);
  });

  it("rejects duplicate product lines before calling the service", async () => {
    const item = { productId: "507f1f77bcf86cd799439012", quantity: 1, buyingPrice: "10.00", sellingPrice: "15.00" };
    const response = await POST(new Request("http://localhost/api/daily-sales", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: record.date, shopName: record.shopName, items: [item, item] }),
    }));
    expect(response.status).toBe(400);
    expect(createDailySale).not.toHaveBeenCalled();
  });
});
