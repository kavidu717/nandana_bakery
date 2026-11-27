import { NextResponse } from "next/server";
import {
  dailySaleApiErrorResponse,
  DailySaleMissingPreconditionError,
} from "../../../../lib/api/daily-sale-errors";
import { readJson } from "../../../../lib/api/product-errors";
import { deleteDailySale, getDailySale, updateDailySale } from "../../../../services/daily-sale.service";
import { objectIdSchema } from "../../../../validations/common.schema";
import { DailySaleUpdateCommandSchema } from "../../../../validations/daily-sale-command.schema";

type RouteContext = { params: Promise<{ id: string }> };

async function validatedId(context: RouteContext): Promise<string> {
  return objectIdSchema.parse((await context.params).id);
}

function parseIfMatch(request: Request): Date {
  const header = request.headers.get("if-match");
  if (!header) throw new DailySaleMissingPreconditionError();
  const value = header.replace(/^"|"$/g, "");
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime()) || timestamp.toISOString() !== value) {
    throw new TypeError("A valid If-Match updatedAt value is required.");
  }
  return timestamp;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    return NextResponse.json({ record: await getDailySale(await validatedId(context)) });
  } catch (error) {
    return dailySaleApiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const expectedUpdatedAt = parseIfMatch(request);
    const input = DailySaleUpdateCommandSchema.parse(await readJson(request));
    const record = await updateDailySale(await validatedId(context), expectedUpdatedAt, input);
    return NextResponse.json({ record });
  } catch (error) {
    if (error instanceof TypeError) return NextResponse.json({ error: error.message }, { status: 400 });
    return dailySaleApiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const expectedUpdatedAt = parseIfMatch(request);
    await deleteDailySale(await validatedId(context), expectedUpdatedAt);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof TypeError) return NextResponse.json({ error: error.message }, { status: 400 });
    return dailySaleApiErrorResponse(error);
  }
}
