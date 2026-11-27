import { Suspense } from "react";
import { DailyStockForm } from "@/components/daily-stock/daily-stock-form";

type EditPageProps = { params: Promise<{ id: string }> };

export default function DailyStockEditPage({ params }: EditPageProps) {
  return (
    <Suspense fallback={<div role="status" className="mx-auto max-w-6xl px-4 py-16 text-sm text-stone-500">Loading daily stock…</div>}>
      <DailyStockEditContent params={params} />
    </Suspense>
  );
}

async function DailyStockEditContent({ params }: EditPageProps) {
  const { id } = await params;
  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10"><DailyStockForm mode="edit" date="" recordId={id} /></div>;
}
