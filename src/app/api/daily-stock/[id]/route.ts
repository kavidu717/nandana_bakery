import { NextResponse } from "next/server";
import { dailyStockApiErrorResponse, MissingEditPreconditionError } from "../../../../lib/api/daily-stock-errors";
import { readJson } from "../../../../lib/api/product-errors";
import { getDailyStock, updateDailyStock } from "../../../../services/daily-stock.service";
import { objectIdSchema } from "../../../../validations/common.schema";
import { DailyStockUpdateCommandSchema } from "../../../../validations/daily-stock-command.schema";

type RouteContext = { params: Promise<{ id: string }> };

async function validatedId(context: RouteContext): Promise<string> {
  return objectIdSchema.parse((await context.params).id);
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const record = await getDailyStock(await validatedId(context));
    return NextResponse.json({ record });
  } catch (error) {
    return dailyStockApiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const ifMatch = request.headers.get("if-match");
    if (!ifMatch) throw new MissingEditPreconditionError();

    const timestamp = ifMatch.replace(/^"|"$/g, "");
    const expectedUpdatedAt = new Date(timestamp);
    if (!Number.isFinite(expectedUpdatedAt.getTime()) || expectedUpdatedAt.toISOString() !== timestamp) {
      return NextResponse.json({ error: "A valid If-Match updatedAt value is required." }, { status: 400 });
    }

    const input = DailyStockUpdateCommandSchema.parse(await readJson(request));
    const record = await updateDailyStock(await validatedId(context), expectedUpdatedAt, input);
    return NextResponse.json({ record });
  } catch (error) {
    return dailyStockApiErrorResponse(error);
  }
}
