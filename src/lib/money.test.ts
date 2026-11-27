import { describe, expect, it } from "vitest";
import {
  calculateLineTotalMinorUnits,
  minorUnitsToDecimalString,
  parseMoneyToMinorUnits,
  sumMinorUnits,
} from "./money";

describe("money helpers", () => {
  it("parses rupee strings into integer cents", () => {
    expect(parseMoneyToMinorUnits("12.34")).toBe(1234);
    expect(parseMoneyToMinorUnits("0.1")).toBe(10);
    expect(parseMoneyToMinorUnits("5")).toBe(500);
  });

  it("rejects negative, exponent, malformed, and over-precision inputs", () => {
    for (const value of ["-1", "+1", "1e2", "1.234", "01.00", "one"]) {
      expect(() => parseMoneyToMinorUnits(value)).toThrow(TypeError);
    }
  });

  it("calculates repeated decimal prices using integer cents", () => {
    const tenCents = parseMoneyToMinorUnits("0.10");
    const lineTotal = calculateLineTotalMinorUnits(3, tenCents);

    expect(lineTotal).toBe(30);
    expect(minorUnitsToDecimalString(lineTotal)).toBe("0.30");
  });

  it("sums totals and converts them to canonical Decimal128 input strings", () => {
    const total = sumMinorUnits([
      calculateLineTotalMinorUnits(3, parseMoneyToMinorUnits("0.10")),
      calculateLineTotalMinorUnits(2, parseMoneyToMinorUnits("12.34")),
    ]);

    expect(total).toBe(2498);
    expect(minorUnitsToDecimalString(total)).toBe("24.98");
  });

  it("rejects invalid quantities and totals outside the safe integer range", () => {
    expect(() => calculateLineTotalMinorUnits(0, 10)).toThrow(RangeError);
    expect(() => calculateLineTotalMinorUnits(2, Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
    expect(() => sumMinorUnits([Number.MAX_SAFE_INTEGER, 1])).toThrow(RangeError);
    expect(() => minorUnitsToDecimalString(1.5)).toThrow(RangeError);
  });
});
