const MAX_SAFE_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

function toSafeNumber(value: bigint, label: string): number {
  if (value < BigInt(0) || value > MAX_SAFE_MINOR_UNITS) {
    throw new RangeError(`${label} exceeds the supported monetary range.`);
  }

  return Number(value);
}

/** Parse a non-negative rupee amount with at most two decimals into cents. */
export function parseMoneyToMinorUnits(value: string): number {
  const normalized = value.trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(normalized);

  if (!match) {
    throw new TypeError("Enter a non-negative amount with no more than two decimal places.");
  }

  const rupees = BigInt(match[1]);
  const cents = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return toSafeNumber(rupees * BigInt(100) + cents, "Amount");
}

/** Convert integer cents to a canonical rupee decimal string without float math. */
export function minorUnitsToDecimalString(minorUnits: number): string {
  assertNonNegativeSafeInteger(minorUnits, "Minor units");

  const value = BigInt(minorUnits);
  const rupees = value / BigInt(100);
  const cents = (value % BigInt(100)).toString().padStart(2, "0");
  return `${rupees}.${cents}`;
}

/** Calculate a line total using integer quantity × integer cents. */
export function calculateLineTotalMinorUnits(
  quantity: number,
  unitPriceMinorUnits: number,
): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("Quantity must be a positive safe integer.");
  }
  assertNonNegativeSafeInteger(unitPriceMinorUnits, "Unit price");

  return toSafeNumber(
    BigInt(quantity) * BigInt(unitPriceMinorUnits),
    "Line total",
  );
}

/** Sum integer cents without introducing floating-point rounding errors. */
export function sumMinorUnits(values: readonly number[]): number {
  const total = values.reduce((sum, value) => {
    assertNonNegativeSafeInteger(value, "Minor-unit amount");
    return sum + BigInt(value);
  }, BigInt(0));

  return toSafeNumber(total, "Total");
}
