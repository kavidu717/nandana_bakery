import { Suspense } from "react";
import Link from "next/link";
import { DailySaleForm } from "@/components/daily-sales/daily-sale-form";

type Props = { params: Promise<{ id: string }> };

export default function DailySaleEditPage({ params }: Props) {
  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
    <Link href="/daily-sales/history" className="text-sm font-medium text-orange-700 hover:text-orange-800">← Back to sales history</Link>
    <header><p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Saved visit</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">View / edit sales</h1></header>
    <Suspense fallback={<div role="status" className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">Loading sales visit…</div>}><DailySaleEditContent params={params} /></Suspense>
  </div>;
}

async function DailySaleEditContent({ params }: Props) {
  const { id } = await params;
  return <DailySaleForm mode="edit" saleId={id} />;
}
