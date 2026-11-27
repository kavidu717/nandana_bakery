import { Types, type ClientSession } from "mongoose";
import DailyStock from "../../models/DailyStock";

/**
 * Serialize transactions that consume or change stock for the same business
 * date. The raw collection call deliberately bypasses Mongoose timestamps, so
 * sales do not change DailyStock.updatedAt and do not invalidate If-Match.
 * MongoDB writes to the same stock document conflict across concurrent
 * transactions; withTransaction can then retry the losing transaction with a
 * fresh snapshot.
 */
export async function acquireDailyStockDateLock(
  date: string,
  session: ClientSession,
): Promise<boolean> {
  const result = await DailyStock.collection.updateOne(
    { date },
    { $inc: { __v: 1 } },
    { session },
  );

  return result.matchedCount === 1;
}

export async function acquireDailyStockDocumentLock(
  id: Types.ObjectId,
  session: ClientSession,
): Promise<boolean> {
  const result = await DailyStock.collection.updateOne(
    { _id: id },
    { $inc: { __v: 1 } },
    { session },
  );
  return result.matchedCount === 1;
}

/** Lock multiple dates in a stable order to avoid transaction deadlocks. */
export async function acquireDailyStockDateLocks(
  dates: readonly string[],
  session: ClientSession,
): Promise<boolean> {
  for (const date of [...new Set(dates)].sort()) {
    if (!(await acquireDailyStockDateLock(date, session))) return false;
  }
  return true;
}
