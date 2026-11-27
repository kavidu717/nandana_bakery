"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import type { DailyStockView } from "@/services/daily-stock.service";
import type { ProductView } from "@/services/product.service";
import { DailyStockCommandSchema, DailyStockUpdateCommandSchema } from "@/validations/daily-stock-command.schema";
import { calculateDailyStockAmounts, formatLkrMinorUnits } from "@/lib/daily-stock-amount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StockLine = {
  productId: string;
  productName: string;
  receivedQuantity: string;
  buyingPrice: string;
  historical: boolean;
};

type DailyStockFormProps = {
  mode: "create" | "edit";
  date: string;
  recordId?: string;
  onCreated?: (record: DailyStockView) => void;
};

export function DailyStockForm({ mode, date: initialDate, recordId, onCreated }: DailyStockFormProps) {
  const [date, setDate] = useState(initialDate);
  const [record, setRecord] = useState<DailyStockView | null>(null);
  const [products, setProducts] = useState<ProductView[]>([]);
  const [items, setItems] = useState<StockLine[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        const productsRequest = fetch("/api/products?status=active", { cache: "no-store", signal: controller.signal });
        const recordRequest = mode === "edit" && recordId
          ? fetch(`/api/daily-stock/${recordId}`, { cache: "no-store", signal: controller.signal })
          : null;
        const [productsResponse, recordResponse] = await Promise.all([productsRequest, recordRequest]);
        const productsBody = await productsResponse.json() as { products?: ProductView[]; error?: string };
        if (!productsResponse.ok) throw new Error(productsBody.error ?? "Could not load active products.");
        setProducts(productsBody.products ?? []);

        if (recordResponse) {
          const recordBody = await recordResponse.json() as { record?: DailyStockView; error?: string };
          if (!recordResponse.ok || !recordBody.record) throw new Error(recordBody.error ?? "Could not load this stock record.");
          const loaded = recordBody.record;
          setRecord(loaded);
          setDate(loaded.date);
          setItems(loaded.items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            receivedQuantity: String(item.receivedQuantity),
            buyingPrice: item.buyingPrice,
            historical: true,
          })));
        }
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Could not load daily stock.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadData();
    return () => controller.abort();
  }, [mode, recordId]);

  const availableProducts = products.filter((product) => !items.some((item) => item.productId === product.id));
  const amountSummary = calculateDailyStockAmounts(items);

  function addSelectedProduct() {
    const product = availableProducts.find((candidate) => candidate.id === selectedProductId);
    if (!product) return;
    setItems((current) => [...current, {
      productId: product.id,
      productName: product.name,
      receivedQuantity: "1",
      buyingPrice: product.defaultBuyingPrice,
      historical: false,
    }]);
    setSelectedProductId("");
    setError("");
  }

  function updateItem(index: number, key: "receivedQuantity" | "buyingPrice", value: string) {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
    setError("");
    setSuccess("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const commandItems = items.map((item) => ({
      productId: item.productId,
      receivedQuantity: Number(item.receivedQuantity),
      buyingPrice: item.buyingPrice,
    }));
    const schema = mode === "create" ? DailyStockCommandSchema : DailyStockUpdateCommandSchema;
    const input = mode === "create"
      ? { date, items: commandItems }
      : { date, items: commandItems };
    const validated = schema.safeParse(input);
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? "Please check the date and product lines.");
      return;
    }
    if (mode === "edit" && (!recordId || !record)) {
      setError("The stock record could not be identified. Reload the page.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(mode === "create" ? "/api/daily-stock" : `/api/daily-stock/${recordId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(mode === "edit" && record ? { "If-Match": `"${record.updatedAt}"` } : {}),
        },
        body: JSON.stringify(validated.data),
      });
      const body = await response.json() as { record?: DailyStockView; error?: string };
      if (!response.ok || !body.record) throw new Error(body.error ?? "Could not save daily stock.");
      setRecord(body.record);
      setItems(body.record.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        receivedQuantity: String(item.receivedQuantity),
        buyingPrice: item.buyingPrice,
        historical: true,
      })));
      setDate(body.record.date);
      setSuccess(mode === "create" ? "Daily stock saved." : "Daily stock changes saved.");
      onCreated?.(body.record);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save daily stock.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div role="status" className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-orange-600" />Loading stock form…</div>;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm shadow-stone-200/40 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">{mode === "create" ? "Products received" : "Edit received stock"}</h2>
          <p className="mt-1 text-sm text-stone-500">Product names and buying prices are saved as this record’s snapshots.</p>
        </div>
        {mode === "edit" && <label className="text-sm font-medium text-stone-700">Record date<Input className="mt-1.5" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}

      <div className="space-y-3">
        {items.map((item, index) => (
          <div key={`${item.productId}-${index}`} className="grid gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3 sm:grid-cols-[minmax(0,1fr)_150px_180px_auto] sm:items-end">
            <div className="min-w-0">
              <p className="text-xs font-medium text-stone-400">Product snapshot{item.historical ? " · existing record" : ""}</p>
              <p className="mt-1 truncate font-semibold text-stone-800">{item.productName}</p>
              <p className="mt-1 text-xs text-stone-500">Stock amount: {amountSummary.lineAmountsMinorUnits[index] === null ? "—" : formatLkrMinorUnits(amountSummary.lineAmountsMinorUnits[index]!)}</p>
            </div>
            <label className="text-xs font-medium text-stone-600">Received quantity
              <Input className="mt-1.5" inputMode="numeric" value={item.receivedQuantity} onChange={(event) => updateItem(index, "receivedQuantity", event.target.value)} disabled={saving} />
            </label>
            <label className="text-xs font-medium text-stone-600">Buying price
              <Input className="mt-1.5" inputMode="decimal" value={item.buyingPrice} onChange={(event) => updateItem(index, "buyingPrice", event.target.value)} disabled={saving} />
            </label>
            {!item.historical && <Button variant="ghost" className="w-fit text-red-700 hover:bg-red-50" aria-label={`Remove ${item.productName}`} disabled={saving} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 aria-hidden="true" className="size-4" /> Remove</Button>}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <p className="text-sm font-semibold text-stone-800">Total Stock Amount</p>
          <p className="text-xs text-stone-500">Sum of received quantity × buying price for these lines.</p>
        </div>
        <p aria-live="polite" className="text-2xl font-bold tabular-nums tracking-tight text-orange-800">
          {amountSummary.totalMinorUnits === null ? "—" : formatLkrMinorUnits(amountSummary.totalMinorUnits)}
        </p>
      </div>
      {amountSummary.totalMinorUnits === null && items.length > 0 && (
        <p role="status" className="text-xs text-amber-700">Enter valid quantities and prices within the supported amount range to calculate the total.</p>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-dashed border-stone-300 p-3 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs font-medium text-stone-600">Add active product
          <select value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100" disabled={saving || availableProducts.length === 0}>
            <option value="">{availableProducts.length ? "Choose a product" : "No additional active products"}</option>
            {availableProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.code}</option>)}
          </select>
        </label>
        <Button variant="secondary" onClick={addSelectedProduct} disabled={!selectedProductId || saving}><Plus aria-hidden="true" className="size-4" /> Add product</Button>
      </div>

      {mode === "edit" && items.some((item) => item.historical && !products.some((product) => product.id === item.productId)) && (
        <p className="text-xs leading-5 text-stone-500">Some saved lines refer to products that are now inactive. Their original snapshots remain available and can still be edited here.</p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:justify-end">
        <Link href={mode === "create" ? "/daily-stock" : "/daily-stock/history"} className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100">Cancel</Link>
        <Button type="submit" disabled={saving || !date || items.length === 0}>{saving ? "Saving…" : mode === "create" ? "Save daily stock" : "Save changes"}</Button>
      </div>
    </form>
  );
}
