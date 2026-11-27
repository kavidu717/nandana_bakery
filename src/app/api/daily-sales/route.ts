import { NextResponse } from "next/server";
import { dailySaleApiErrorResponse } from "../../../lib/api/daily-sale-errors";
import { readJson } from "../../../lib/api/product-errors";
import { createDailySale, listDailySales } from "../../../services/daily-sale.service";
import { DailySaleCommandSchema } from "../../../validations/daily-sale-command.schema";
import { businessDateSchema } from "../../../validations/common.schema";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const dateValue = url.searchParams.get("date");
  const shopSearch = url.searchParams.get("shop") ?? "";
  const limitValue = url.searchParams.get("limit");
  if (shopSearch.length > 100) return NextResponse.json({ error: "Shop search must be 100 characters or fewer." }, { status: 400 });

  try {
    const date = dateValue === null ? undefined : businessDateSchema.parse(dateValue);
    const limit = limitValue === null ? 100 : Number(limitValue);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "Limit must be between 1 and 100." }, { status: 400 });
    }
    const records = await listDailySales({ date, shopSearch, limit });
    return NextResponse.json({ records });
  } catch (error) {
    return dailySaleApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = DailySaleCommandSchema.parse(await readJson(request));
    const record = await createDailySale(input);
    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    return dailySaleApiErrorResponse(error);
  }
}
