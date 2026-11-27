import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MalformedJsonError } from "./product-errors";

export class DailyStockNotFoundError extends Error {
  constructor() {
    super("Daily stock record not found.");
    this.name = "DailyStockNotFoundError";
  }
}

export class DuplicateDailyStockDateError extends Error {
  constructor(readonly date: string) {
    super(`A daily stock record already exists for ${date}.`);
    this.name = "DuplicateDailyStockDateError";
  }
}

export class InactiveStockProductError extends Error {
  constructor() {
    super("One or more selected products are no longer active. Refresh the product list.");
    this.name = "InactiveStockProductError";
  }
}

export class DailyStockEditConflictError extends Error {
  constructor() {
    super("This daily stock record changed after it was loaded. Reload before saving again.");
    this.name = "DailyStockEditConflictError";
  }
}

export class MissingEditPreconditionError extends Error {
  constructor() {
    super("Reload the daily stock record before editing it.");
    this.name = "MissingEditPreconditionError";
  }
}

export class DailyStockBelowSoldQuantityError extends Error {
  constructor() {
    super("Received quantities cannot be reduced below quantities already sold for this date.");
    this.name = "DailyStockBelowSoldQuantityError";
  }
}

export function dailyStockApiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json({
      error: "Please correct the submitted stock details.",
      details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    }, { status: 400 });
  }
  if (error instanceof MalformedJsonError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof DailyStockNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof DuplicateDailyStockDateError) {
    return NextResponse.json({ error: error.message, date: error.date }, { status: 409 });
  }
  if (error instanceof InactiveStockProductError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof DailyStockEditConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof DailyStockBelowSoldQuantityError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof MissingEditPreconditionError) {
    return NextResponse.json({ error: error.message }, { status: 428 });
  }
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
