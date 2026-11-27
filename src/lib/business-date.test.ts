import { describe, expect, it } from "vitest";
import { getTodayBusinessDate, isBusinessDate } from "./business-date";

describe("business date helpers", () => {
  it("returns a real YYYY-MM-DD date in the Asia/Colombo timezone", () => {
    expect(getTodayBusinessDate(new Date("2026-11-26T19:00:00.000Z"))).toBe("2026-11-27");
    expect(isBusinessDate(getTodayBusinessDate(new Date("2026-11-26T19:00:00.000Z")))).toBe(true);
  });

  it("keeps date-only values as calendar dates", () => {
    expect(isBusinessDate("2024-02-29")).toBe(true);
    expect(isBusinessDate("2026-02-29")).toBe(false);
    expect(isBusinessDate("2026-11-27T00:00:00Z")).toBe(false);
  });
});
