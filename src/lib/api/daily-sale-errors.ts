import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MalformedJsonError } from "./product-errors";

export class DailySaleNotFoundError extends Error {
  constructor() { super("Sales record not found."); this.name = "DailySaleNotFoundError"; }
}
export class DailySaleStockUnavailableError extends Error {
  constructor() { super("No daily stock record exists for this date."); this.name = "DailySaleStockUnavailableError"; }
}
export class DailySaleInsufficientStockError extends Error {
  constructor(readonly productName: string) {
    super(`There is not enough stock available for ${productName} on this date.`);
    this.name = "DailySaleInsufficientStockError";
  }
}
export class DailySaleInactiveProductError extends Error {
  constructor() { super("One or more newly selected products are inactive. Refresh the product list."); this.name = "DailySaleInactiveProductError"; }
}
export class DailySaleEditConflictError extends Error {
  constructor() { super("This sales record changed after it was loaded. Reload before continuing."); this.name = "DailySaleEditConflictError"; }
}
export class DailySaleMissingPreconditionError extends Error {
  constructor() { super("Reload the sales record before editing or deleting it."); this.name = "DailySaleMissingPreconditionError"; }
}

export function dailySaleApiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ZodError) return NextResponse.json({
    error: "Please correct the submitted sales details.",
    details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  }, { status: 400 });
  if (error instanceof MalformedJsonError) return NextResponse.json({ error: error.message }, { status: 400 });
  if (error instanceof DailySaleNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
  if (error instanceof DailySaleStockUnavailableError) return NextResponse.json({ error: error.message }, { status: 409 });
  if (error instanceof DailySaleInsufficientStockError) return NextResponse.json({ error: error.message, productName: error.productName }, { status: 409 });
  if (error instanceof DailySaleInactiveProductError) return NextResponse.json({ error: error.message }, { status: 409 });
  if (error instanceof DailySaleEditConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
  if (error instanceof DailySaleMissingPreconditionError) return NextResponse.json({ error: error.message }, { status: 428 });
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
