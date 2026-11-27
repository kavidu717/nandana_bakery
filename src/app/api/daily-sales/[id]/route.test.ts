import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteDailySale, getDailySale, updateDailySale } from "../../../../services/daily-sale.service";
import { DailySaleEditConflictError } from "../../../../lib/api/daily-sale-errors";
import { DELETE, GET, PATCH } from "./route";

vi.mock("../../../../services/daily-sale.service", () => ({ deleteDailySale: vi.fn(), getDailySale: vi.fn(), updateDailySale: vi.fn() }));
const id = "507f1f77bcf86cd799439011";
const updatedAt = "2026-11-27T09:00:00.000Z";
const context = { params: Promise.resolve({ id }) };
const request = (method: string, body?: unknown, ifMatch = updatedAt) => new Request(`http://localhost/api/daily-sales/${id}`, {
  method,
  headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(ifMatch ? { "If-Match": `"${ifMatch}"` } : {}) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

describe("Daily sale item API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("gets one record", async () => {
    vi.mocked(getDailySale).mockResolvedValue({ id, date: "2026-11-27", shopName: "Corner", items: [], totalQuantity: 0, totalSalesAmount: "0.00", createdAt: updatedAt, updatedAt });
    expect((await GET(request("GET"), context)).status).toBe(200);
  });

  it("requires If-Match and maps stale edits to conflict", async () => {
    expect((await PATCH(request("PATCH", { shopName: "New shop" }, ""), context)).status).toBe(428);
    vi.mocked(updateDailySale).mockRejectedValue(new DailySaleEditConflictError());
    expect((await PATCH(request("PATCH", { shopName: "New shop" }), context)).status).toBe(409);
  });

  it("deletes only with the current version precondition", async () => {
    vi.mocked(deleteDailySale).mockResolvedValue(undefined);
    expect((await DELETE(request("DELETE", undefined, ""), context)).status).toBe(428);
    expect((await DELETE(request("DELETE"), context)).status).toBe(204);
  });
});
