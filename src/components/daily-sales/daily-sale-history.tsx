"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { History, LoaderCircle } from "lucide-react";
import type { DailySaleView } from "@/services/daily-sale.service";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DeleteSaleDialog } from "./delete-sale-dialog";
import { calculateDailySaleAmounts, summarizeDailySalesForDate } from "@/lib/daily-sale-amount";
import { getTodayBusinessDate } from "@/lib/business-date";

function formatMinor(value: number | bigint | null) {
  if (value === null) return "—";
  const amount = typeof value === "bigint" ? value : BigInt(value);
  const isNegative = amount < BigInt(0);
  const absolute = isNegative ? -amount : amount;
  return `${isNegative ? "−" : ""}Rs. ${(absolute / BigInt(100)).toLocaleString("en-LK")}.${String(absolute % BigInt(100)).padStart(2, "0")}`;
}

function lkr(value: string) {
  const [rupeesText = "0", centsText = "00"] = value.split(".");
  return `Rs. ${BigInt(rupeesText).toLocaleString("en-LK")}.${centsText.padEnd(2, "0").slice(0, 2)}`;
}

export function DailySaleHistory() {
  const [records, setRecords] = useState<DailySaleView[]>([]);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const visibleRecords = useMemo(() => records.filter((record) => record.date === date), [records, date]);
  const dateSummary = useMemo(() => summarizeDailySalesForDate(date, visibleRecords), [date, visibleRecords]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDate(getTodayBusinessDate()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!date) return;
    setLoading(true); setError(""); setRecords([]);
    try {
      const query = new URLSearchParams({ date });
      const response = await fetch(`/api/daily-sales?${query}`, { cache: "no-store", signal });
      const body = await response.json() as { records?: DailySaleView[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load sales history.");
      setRecords((body.records ?? []).filter((record) => record.date === date));
    } catch (caught) { if (!signal?.aborted) setError(caught instanceof Error ? caught.message : "Could not load sales history."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [date]);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [date, load]);

  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Saved shop visits</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Sales history</h1><p className="mt-2 text-sm text-stone-500">Each visit is listed separately with the saved product and price snapshots.</p></div><Link href="/daily-sales" className="inline-flex min-h-10 w-fit items-center justify-center rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">New sales visit</Link></header>
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"><label className="block max-w-xs text-sm font-medium text-stone-700">Sales date<Input type="date" className="mt-1.5" value={date} onChange={(event) => setDate(event.target.value)} /></label><p className="mt-2 text-xs text-stone-400">Changing the date loads all visits for that date.</p></section>
    {error && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"><span>{error}</span><Button variant="secondary" onClick={() => void load()}>Try again</Button></div>}
    {loading ? <div role="status" className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500"><LoaderCircle className="mr-2 inline size-4 animate-spin" />Loading visits for {date || "selected date"}…</div> : !error && visibleRecords.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center"><History className="size-7 text-stone-300" /><h2 className="mt-3 font-semibold text-stone-800">No sales visits for {date}</h2><p className="mt-1 text-sm text-stone-500">Choose another date or record a visit for this date.</p></div> : !error && (
      <div className="space-y-4">{visibleRecords.map((record) => {
        const amounts = calculateDailySaleAmounts(record.items);
        return <article key={record.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <header className="flex flex-col justify-between gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:px-5"><div><p className="text-xs font-medium uppercase tracking-wide text-stone-500">{record.date}</p><h2 className="mt-1 text-lg font-semibold text-stone-900">{record.shopName}</h2><p className="mt-1 text-sm text-stone-500">{record.totalQuantity} item{record.totalQuantity === 1 ? "" : "s"} · {record.items.length} product line{record.items.length === 1 ? "" : "s"}</p></div><div className="flex flex-wrap items-center gap-2"><Link href={`/daily-sales/${record.id}/edit`} className="inline-flex min-h-9 items-center rounded-lg border border-stone-200 px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50">View / edit</Link><DeleteSaleDialog record={record} onDeleted={() => void load()} /></div></header>
          <div className="grid gap-3 border-b border-stone-100 bg-orange-50/50 p-4 sm:grid-cols-3"><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit buying cost<strong className="mt-1 block text-base normal-case tabular-nums text-stone-800">{formatMinor(amounts.totalBuyingCostMinorUnits)}</strong></p><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit sales amount<strong className="mt-1 block text-base normal-case tabular-nums text-orange-800">{formatMinor(amounts.totalSalesAmountMinorUnits)}</strong></p><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit gross profit<strong className="mt-1 block text-base normal-case tabular-nums text-emerald-800">{formatMinor(amounts.totalGrossProfitMinorUnits)}</strong></p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500"><tr><th className="px-4 py-3 font-semibold">Product snapshot</th><th className="px-4 py-3 text-right font-semibold">Quantity</th><th className="px-4 py-3 text-right font-semibold">Buying price</th><th className="px-4 py-3 text-right font-semibold">Selling price</th><th className="px-4 py-3 text-right font-semibold">Buying cost</th><th className="px-4 py-3 text-right font-semibold">Sales amount</th><th className="px-4 py-3 text-right font-semibold">Gross profit</th></tr></thead><tbody className="divide-y divide-stone-100">{record.items.map((item, index) => <tr key={item.productId}><td className="px-4 py-3 font-medium text-stone-800">{item.productName}</td><td className="px-4 py-3 text-right tabular-nums text-stone-600">{item.quantity}</td><td className="px-4 py-3 text-right tabular-nums text-stone-600">{lkr(item.buyingPrice)}</td><td className="px-4 py-3 text-right tabular-nums text-stone-600">{lkr(item.sellingPrice)}</td><td className="px-4 py-3 text-right tabular-nums text-stone-600">{formatMinor(amounts.lines[index]?.buyingCostMinorUnits ?? null)}</td><td className="px-4 py-3 text-right tabular-nums text-stone-600">{formatMinor(amounts.lines[index]?.salesAmountMinorUnits ?? null)}</td><td className="px-4 py-3 text-right font-semibold tabular-nums text-stone-800">{formatMinor(amounts.lines[index]?.grossProfitMinorUnits ?? null)}</td></tr>)}</tbody></table></div>
        </article>;
      })}</div>
    )}
    {date && !loading && !error && <section aria-label={`Totals for ${date}`} className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 sm:p-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Selected date totals</p><h2 className="mt-1 text-lg font-semibold text-stone-900">{date}</h2></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><SummaryValue label="Shop visits" value={String(dateSummary.totalVisits)} /><SummaryValue label="Total quantity" value={dateSummary.totalQuantity === null ? "—" : String(dateSummary.totalQuantity)} /><SummaryValue label="Buying cost" value={formatMinor(dateSummary.totalBuyingCostMinorUnits)} /><SummaryValue label="Sales amount" value={formatMinor(dateSummary.totalSalesAmountMinorUnits)} /><SummaryValue label="Gross profit" value={formatMinor(dateSummary.totalGrossProfitMinorUnits)} /></div></section>}
  </div>;
}

function SummaryValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-white/80 p-3"><p className="text-xs font-medium text-stone-500">{label}</p><p className="mt-1 text-base font-bold tabular-nums text-stone-800">{value}</p></div>;
}
