import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ProductNotFoundError extends Error {
  constructor() {
    super("Product not found.");
    this.name = "ProductNotFoundError";
  }
}

export class DuplicateProductCodeError extends Error {
  constructor() {
    super("A product with this code already exists.");
    this.name = "DuplicateProductCodeError";
  }
}

export class MalformedJsonError extends Error {
  constructor() {
    super("Request body must contain valid JSON.");
    this.name = "MalformedJsonError";
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new MalformedJsonError();
  }
}

export function productApiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  if (error instanceof ProductNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  if (error instanceof DuplicateProductCodeError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  if (error instanceof MalformedJsonError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}
