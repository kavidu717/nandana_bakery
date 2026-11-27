"use client";

import { useState } from "react";
import { AlertTriangle, LoaderCircle, Trash2 } from "lucide-react";
import type { DailySaleView } from "@/services/daily-sale.service";
import { Button } from "@/components/ui/button";

export function DeleteSaleDialog({ record, onDeleted }: { record: DailySaleView; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/daily-sales/${record.id}`, { method: "DELETE", headers: { "If-Match": `"${record.updatedAt}"` } });
      if (!response.ok) {
        const body = await response.json() as { error?: string };
        throw new Error(body.error ?? "Could not delete this sales visit.");
      }
      onDeleted();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete this sales visit."); }
    finally { setBusy(false); }
  }

  return <>
    <Button type="button" variant="ghost" className="w-fit text-red-700 hover:bg-red-50" onClick={() => setOpen(true)}><Trash2 aria-hidden="true" className="size-4" /> Delete visit</Button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4" role="presentation">
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-sale-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700"><AlertTriangle aria-hidden="true" className="size-5" /></span><div><h2 id="delete-sale-title" className="font-semibold text-stone-900">Delete this sales visit?</h2><p className="mt-1 text-sm leading-6 text-stone-600">This permanently removes the {record.date} visit for {record.shopName}. Its quantities will become available again for that date.</p></div></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button><Button type="button" variant="danger" disabled={busy} onClick={() => void confirmDelete()}>{busy ? <><LoaderCircle className="size-4 animate-spin" /> Deleting…</> : <><Trash2 className="size-4" /> Delete permanently</>}</Button></div>
      </section>
    </div>}
  </>;
}
