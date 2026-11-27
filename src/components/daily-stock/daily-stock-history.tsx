"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { History, LoaderCircle } from "lucide-react";
import type { DailyStockView } from "@/services/daily-stock.service";
import { StockSnapshotTable } from "@/components/daily-stock/daily-stock-entry";
import { Button } from "@/components/ui/button";

export function DailyStockHistory() {
  const [records, setRecords] = useState<DailyStockView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadHistory(signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/daily-stock?limit=100", { cache: "no-store", signal });
      const body = await response.json() as { records?: DailyStockView[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load stock history.");
      setRecords(body.records ?? []);
    } catch (caught) {
      if (!signal?.aborted) setError(caught instanceof Error ? caught.message : "Could not load stock history.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => void loadHistory(controller.signal), 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Daily records</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Stock history</h1><p className="mt-2 text-sm leading-6 text-stone-500">Historical product names and buying prices remain as recorded.</p></div>
        <Link href="/daily-stock" className="inline-flex min-h-10 w-fit items-center justify-center rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">New daily stock</Link>
      </header>

      {error && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"><span>{error}</span><Button variant="secondary" onClick={() => void loadHistory()}>Try again</Button></div>}
      {loading ? <div role="status" className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-orange-600" />Loading stock history…</div> : !error && records.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center"><History aria-hidden="true" className="size-7 text-stone-300" /><h2 className="mt-3 font-semibold text-stone-800">No daily stock records yet</h2><p className="mt-1 text-sm text-stone-500">Saved daily records will appear here.</p></div>
      ) : (
        <div className="space-y-4">{records.map((record) => <article key={record.id} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm shadow-stone-200/40 sm:p-5"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-semibold text-stone-900">{record.date}</h2><p className="mt-1 text-sm text-stone-500">{record.items.length} product line{record.items.length === 1 ? "" : "s"}</p></div><Link href={`/daily-stock/${record.id}/edit`} className="inline-flex min-h-9 w-fit items-center justify-center rounded-lg border border-stone-200 px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50">View / edit</Link></div><StockSnapshotTable record={record} /></article>)}</div>
      )}
    </div>
  );
}
