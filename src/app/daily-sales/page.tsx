import Link from "next/link";
import { DailySaleForm } from "@/components/daily-sales/daily-sale-form";

export default function DailySalesPage() {
  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Sales entry</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Daily sales</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Record each shop visit separately. Sales are checked against products received on that same date.</p></div><Link href="/daily-sales/history" className="inline-flex min-h-10 w-fit items-center justify-center rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">Sales history</Link></header>
    <DailySaleForm mode="create" />
  </div>;
}
