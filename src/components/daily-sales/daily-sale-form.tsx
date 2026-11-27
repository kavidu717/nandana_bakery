"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, LoaderCircle, Plus, Search, Trash2 } from "lucide-react";
import { getTodayBusinessDate } from "@/lib/business-date";
import { calculateDailySaleAmounts } from "@/lib/daily-sale-amount";
import { addOrMergeSaleProduct, loadActiveSaleProducts, updateSaleLinePrice, type DailySaleLine } from "@/lib/daily-sale-product-picker";
import type { ProductView } from "@/services/product.service";
import type { DailySaleView } from "@/services/daily-sale.service";
import { DailySaleCommandSchema, DailySaleUpdateCommandSchema } from "@/validations/daily-sale-command.schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeleteSaleDialog } from "./delete-sale-dialog";

type Props = { mode: "create" | "edit"; saleId?: string };

function formatLkr(minorUnits: number | bigint | null): string {
  if (minorUnits === null) return "—";
  const value = typeof minorUnits === "bigint" ? minorUnits : BigInt(minorUnits);
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  const rupees = absolute / BigInt(100);
  const cents = String(absolute % BigInt(100)).padStart(2, "0");
  return `${negative ? "−" : ""}Rs. ${rupees.toLocaleString("en-LK")}.${cents}`;
}

export function DailySaleForm({ mode, saleId }: Props) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [shopName, setShopName] = useState("");
  const [items, setItems] = useState<DailySaleLine[]>([]);
  const [products, setProducts] = useState<ProductView[]>([]);
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [record, setRecord] = useState<DailySaleView | null>(null);
  const totals = useMemo(() => calculateDailySaleAmounts(items), [items]);

  useEffect(() => {
    if (mode === "create") {
      const timeout = window.setTimeout(() => setDate(getTodayBusinessDate()), 0);
      return () => window.clearTimeout(timeout);
    }
    if (!saleId) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void fetch(`/api/daily-sales/${saleId}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          const body = await response.json() as { record?: DailySaleView; error?: string };
          if (!response.ok || !body.record) throw new Error(body.error ?? "Could not load this sales visit.");
          setRecord(body.record);
          setDate(body.record.date);
          setShopName(body.record.shopName);
          setItems(body.record.items.map((item) => ({
            productId: item.productId, productName: item.productName, quantity: String(item.quantity),
            buyingPrice: item.buyingPrice, sellingPrice: item.sellingPrice,
          })));
        })
        .catch((caught: unknown) => { if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Could not load this sales visit."); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 0);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [mode, saleId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setProductsLoading(true);
      void loadActiveSaleProducts(search, controller.signal)
        .then((loadedProducts) => { setProducts(loadedProducts); })
        .catch((caught: unknown) => { if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Could not load products."); })
        .finally(() => { if (!controller.signal.aborted) setProductsLoading(false); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [search]);

  function addProduct(product: ProductView) {
    setItems((current) => addOrMergeSaleProduct(current, product));
    setSearch("");
    setPickerOpen(false);
    setError("");
    setSuccess("");
  }

  function updateItem(index: number, field: "quantity" | "buyingPrice" | "sellingPrice", value: string) {
    setItems((current) => current.map((item, lineIndex) => lineIndex === index
      ? field === "quantity" ? { ...item, quantity: value } : updateSaleLinePrice(item, field, value)
      : item));
    setError("");
    setSuccess("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess("");
    const command = { date, shopName, items: items.map((item) => ({ productId: item.productId, quantity: Number(item.quantity), buyingPrice: item.buyingPrice, sellingPrice: item.sellingPrice })) };
    const schema = mode === "create" ? DailySaleCommandSchema : DailySaleUpdateCommandSchema;
    const parsed = schema.safeParse(command);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check the visit details."); return; }
    if (mode === "edit" && (!record || !saleId)) { setError("This sales visit could not be identified. Reload the page."); return; }
    setSaving(true);
    try {
      const response = await fetch(mode === "create" ? "/api/daily-sales" : `/api/daily-sales/${saleId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json", ...(record && mode === "edit" ? { "If-Match": `"${record.updatedAt}"` } : {}) },
        body: JSON.stringify(parsed.data),
      });
      const body = await response.json() as { record?: DailySaleView; error?: string };
      if (!response.ok || !body.record) throw new Error(body.error ?? "Could not save this sales visit.");
      setRecord(body.record);
      if (mode === "create") {
        setItems([]);
        setSuccess("Sales visit saved. You can enter another visit for this date.");
      } else {
        setItems(body.record.items.map((item) => ({ productId: item.productId, productName: item.productName, quantity: String(item.quantity), buyingPrice: item.buyingPrice, sellingPrice: item.sellingPrice })));
        setSuccess("Sales visit updated.");
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save this sales visit."); }
    finally { setSaving(false); }
  }

  if (loading) return <div role="status" className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500"><LoaderCircle className="mr-2 inline size-4 animate-spin" />Loading sales visit…</div>;

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertCircle className="size-4 shrink-0" />{error}</div>}
      {success && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="size-4 shrink-0" />{success}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-stone-700">Visit date<Input className="mt-1.5" type="date" value={date} onChange={(event) => setDate(event.target.value)} disabled={saving} required /></label>
        <label className="text-sm font-medium text-stone-700">Shop name<Input className="mt-1.5" value={shopName} onChange={(event) => setShopName(event.target.value)} disabled={saving} maxLength={100} placeholder="Enter shop name" required /></label>
      </div>
      <p className="-mt-2 text-xs text-stone-400">Today’s date uses Asia/Colombo time. Each saved visit creates its own sales record.</p>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-semibold text-stone-900">Products sold</h2><span className="text-xs text-stone-500">{items.length} line{items.length === 1 ? "" : "s"}</span></div>
        {items.length === 0 ? <div className="rounded-xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">Search for an active product to add a sale line.</div> : (
          <div className="space-y-3">
            {items.map((item, index) => (
              <article key={item.productId} className="grid gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(140px,1.4fr)_100px_140px_140px_140px_auto] lg:items-end">
                <div className="sm:col-span-2 lg:col-span-1"><p className="text-xs text-stone-500">Product snapshot</p><p className="mt-1 font-medium text-stone-800">{item.productName}</p></div>
                <label className="text-xs font-medium text-stone-600">Quantity<Input className="mt-1" inputMode="numeric" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} disabled={saving} /></label>
                <label className="text-xs font-medium text-stone-600">Buying price (Rs.)<Input className="mt-1" inputMode="decimal" value={item.buyingPrice} onChange={(event) => updateItem(index, "buyingPrice", event.target.value)} disabled={saving} /></label>
                <label className="text-xs font-medium text-stone-600">Selling price (Rs.)<Input className="mt-1" inputMode="decimal" value={item.sellingPrice} onChange={(event) => updateItem(index, "sellingPrice", event.target.value)} disabled={saving} /></label>
                <Button type="button" variant="ghost" className="w-fit text-red-700 hover:bg-red-50" aria-label={`Remove ${item.productName}`} disabled={saving} onClick={() => setItems((current) => current.filter((_, lineIndex) => lineIndex !== index))}><Trash2 aria-hidden="true" className="size-4" /> Remove</Button>
                <div className="col-span-full grid grid-cols-3 gap-2 rounded-lg bg-white px-3 py-2 text-xs">
                  <p className="text-stone-500">Buying cost <strong className="block text-sm tabular-nums text-stone-800">{formatLkr(totals.lines[index]?.buyingCostMinorUnits ?? null)}</strong></p>
                  <p className="text-stone-500">Sales amount <strong className="block text-sm tabular-nums text-stone-800">{formatLkr(totals.lines[index]?.salesAmountMinorUnits ?? null)}</strong></p>
                  <p className="text-stone-500">Gross profit <strong className="block text-sm tabular-nums text-emerald-800">{formatLkr(totals.lines[index]?.grossProfitMinorUnits ?? null)}</strong></p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-xl border border-dashed border-stone-300 p-3">
        <label htmlFor="sale-product-search" className="block text-sm font-medium text-stone-700">Select active product</label>
        <span className="relative block"><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" /><Input id="sale-product-search" role="combobox" aria-autocomplete="list" aria-expanded={pickerOpen} aria-controls="sale-product-options" aria-label="Search active products" className="pl-9" value={search} onFocus={() => setPickerOpen(true)} onKeyDown={(event) => { if (event.key === "Escape") setPickerOpen(false); }} onChange={(event) => { setSearch(event.target.value); setPickerOpen(true); }} placeholder="Search by product name or code" disabled={saving} /></span>
        {pickerOpen && <div id="sale-product-options" className="max-h-56 overflow-y-auto rounded-lg border border-stone-200 bg-white shadow-sm" role="listbox" aria-label="Active products">
          {productsLoading ? <p role="status" className="p-3 text-sm text-stone-500">Loading active products…</p> : products.length === 0 ? <p className="p-3 text-sm text-stone-500">No active products found.</p> : products.map((product) => <button type="button" role="option" aria-selected="false" key={product.id} onMouseDown={(event) => event.preventDefault()} onClick={() => addProduct(product)} className="flex w-full items-center justify-between gap-3 border-b border-stone-100 px-3 py-2.5 text-left last:border-0 hover:bg-orange-50"><span><span className="block text-sm font-medium text-stone-800">{product.name}</span><span className="text-xs text-stone-500">{product.code}</span></span><span className="text-right text-xs text-stone-500"><span className="block">Buy Rs. {product.defaultBuyingPrice}</span><span className="block">Sell Rs. {product.defaultSellingPrice}</span></span></button>)}</div>}
      </section>

      {items.length > 0 && <div className="grid gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 sm:grid-cols-3">
        <div><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit buying cost</p><p className="mt-1 text-xl font-bold tabular-nums text-stone-800">{formatLkr(totals.totalBuyingCostMinorUnits)}</p></div>
        <div><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit sales amount</p><p className="mt-1 text-xl font-bold tabular-nums text-orange-800">{formatLkr(totals.totalSalesAmountMinorUnits)}</p></div>
        <div><p className="text-xs font-medium uppercase tracking-wide text-stone-500">Visit gross profit</p><p aria-live="polite" className="mt-1 text-xl font-bold tabular-nums text-emerald-800">{formatLkr(totals.totalGrossProfitMinorUnits)}</p></div>
      </div>}

      <div className="flex flex-col-reverse gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        {mode === "edit" && record ? <DeleteSaleDialog record={record} onDeleted={() => router.push("/daily-sales/history")} /> : <span />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row"><Link href={mode === "create" ? "/daily-sales/history" : "/daily-sales/history"} className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100">Cancel</Link><Button type="submit" disabled={saving || !date || !shopName.trim() || items.length === 0}>{saving ? "Saving…" : mode === "create" ? <><Plus className="size-4" /> Save this visit</> : "Save changes"}</Button></div>
      </div>
    </form>
  );
}
