import { NextResponse } from "next/server";
import { dailyStockApiErrorResponse } from "../../../lib/api/daily-stock-errors";
import { readJson } from "../../../lib/api/product-errors";
import { createDailyStock, getDailyStockByDate, listDailyStockHistory } from "../../../services/daily-stock.service";
import { DailyStockCommandSchema } from "../../../validations/daily-stock-command.schema";
import { businessDateSchema } from "../../../validations/common.schema";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const dateValue = url.searchParams.get("date");

  try {
    if (dateValue !== null) {
      const date = businessDateSchema.parse(dateValue);
      const record = await getDailyStockByDate(date);
      return NextResponse.json({ record });
    }

    const limitValue = url.searchParams.get("limit");
    const limit = limitValue === null ? 100 : Number(limitValue);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "Limit must be between 1 and 100." }, { status: 400 });
    }

    const records = await listDailyStockHistory(limit);
    return NextResponse.json({ records });
  } catch (error) {
    return dailyStockApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = DailyStockCommandSchema.parse(await readJson(request));
    const record = await createDailyStock(input);
    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    return dailyStockApiErrorResponse(error);
  }
}
