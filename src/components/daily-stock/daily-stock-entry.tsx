"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, CalendarDays, History } from "lucide-react";
import { getTodayBusinessDate } from "@/lib/business-date";
import { calculateDailyStockAmounts, formatLkrMinorUnits } from "@/lib/daily-stock-amount";
import type { DailyStockView } from "@/services/daily-stock.service";
import { Input } from "@/components/ui/input";
import { DailyStockForm } from "@/components/daily-stock/daily-stock-form";

export function DailyStockEntry() {
  const [date, setDate] = useState("");
  const [record, setRecord] = useState<DailyStockView | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => setDate(getTodayBusinessDate()), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setChecking(true);
      setError("");
      void fetch(`/api/daily-stock?date=${encodeURIComponent(date)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          const body = await response.json() as { record?: DailyStockView | null; error?: string };
          if (!response.ok) throw new Error(body.error ?? "Could not load this date.");
          setRecord(body.record ?? null);
        })
        .catch((caught: unknown) => {
          if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Could not load this date.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setChecking(false);
        });
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [date]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Stock received</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Daily stock</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Record only products received on the selected date. Previous days’ remaining stock is not carried forward.</p>
        </div>
        <Link href="/daily-stock/history" className="inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm hover:bg-stone-50">
          <History aria-hidden="true" className="size-4" /> Stock history
        </Link>
      </header>

      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm shadow-stone-200/40 sm:p-5">
        <label htmlFor="stock-date" className="mb-1.5 block text-sm font-medium text-stone-700">Stock date</label>
        <div className="relative max-w-xs">
          <CalendarDays aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <Input id="stock-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="pl-10" />
        </div>
        <p className="mt-2 text-xs text-stone-400">Today is calculated using Asia/Colombo time.</p>
      </section>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertCircle aria-hidden="true" className="size-4" />{error}</div>
      ) : checking ? (
        <div role="status" className="animate-pulse rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">Checking this date…</div>
      ) : record ? (
        <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-stone-200/40 sm:p-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="text-sm font-medium text-stone-500">Record exists for</p>
              <h2 className="mt-1 text-xl font-semibold text-stone-900">{record.date}</h2>
              <p className="mt-1 text-sm text-stone-500">{record.items.length} product line{record.items.length === 1 ? "" : "s"}</p>
            </div>
            <Link href={`/daily-stock/${record.id}/edit`} className="inline-flex min-h-10 w-fit items-center justify-center rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">Edit this record</Link>
          </div>
          <StockSnapshotTable record={record} />
          <p className="text-xs text-stone-400">This record is the only stock entry for this date. Creating another is disabled.</p>
        </section>
      ) : date ? (
        <DailyStockForm key={date} mode="create" date={date} onCreated={setRecord} />
      ) : null}
    </div>
  );
}

export function StockSnapshotTable({ record }: { record: DailyStockView }) {
  const amountSummary = calculateDailyStockAmounts(record.items);

  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
          <tr><th className="px-4 py-3 font-semibold">Product snapshot</th><th className="px-4 py-3 text-right font-semibold">Received</th><th className="px-4 py-3 text-right font-semibold">Buying price</th><th className="px-4 py-3 text-right font-semibold">Stock amount</th></tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {record.items.map((item, index) => (
            <tr key={`${item.productId}-${index}`}>
              <td className="px-4 py-3 font-medium text-stone-800">{item.productName}</td>
              <td className="px-4 py-3 text-right tabular-nums text-stone-600">{item.receivedQuantity}</td>
              <td className="px-4 py-3 text-right tabular-nums text-stone-600">Rs. {item.buyingPrice}</td>
              <td className="px-4 py-3 text-right tabular-nums text-stone-700">{amountSummary.lineAmountsMinorUnits[index] === null ? "—" : formatLkrMinorUnits(amountSummary.lineAmountsMinorUnits[index]!)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-orange-100 bg-orange-50/70">
          <tr>
            <th colSpan={3} className="px-4 py-3 text-right font-semibold text-stone-800">Total Stock Amount</th>
            <td className="px-4 py-3 text-right font-bold tabular-nums text-orange-800">{amountSummary.totalMinorUnits === null ? "—" : formatLkrMinorUnits(amountSummary.totalMinorUnits)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
