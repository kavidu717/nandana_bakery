"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, LoaderCircle, PackagePlus, Pencil, Search } from "lucide-react";
import type { ProductView, ProductStatusFilter } from "@/services/product.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeactivateProductDialog } from "@/components/products/deactivate-product-dialog";

type ProductListResponse = { products: ProductView[] };
type ApiError = { error?: string };

const statusOptions: { value: ProductStatusFilter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "all", label: "All products" },
];

function formatPrice(value: string): string {
  return `Rs. ${value}`;
}

export function ProductList() {
  const [products, setProducts] = useState<ProductView[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<ProductStatusFilter>("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [pendingProduct, setPendingProduct] = useState<ProductView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const loadProducts = useCallback(async (signal: AbortSignal) => {
    const params = new URLSearchParams({ status });
    if (debouncedSearch) params.set("search", debouncedSearch);

    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/products?${params.toString()}`, {
        cache: "no-store",
        signal,
      });
      const body = (await response.json()) as ProductListResponse & ApiError;
      if (!response.ok) throw new Error(body.error ?? "Could not load products.");
      setProducts(body.products);
    } catch (caught) {
      if (signal.aborted) return;
      setError(caught instanceof Error ? caught.message : "Could not load products.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [debouncedSearch, status]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void loadProducts(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [loadProducts, reload]);

  async function updateActiveState(product: ProductView, isActive: boolean) {
    setBusyId(product.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      const body = (await response.json()) as ApiError;
      if (!response.ok) throw new Error(body.error ?? "Could not update product status.");
      setPendingProduct(null);
      setNotice(isActive ? "Product activated." : "Product deactivated.");
      setReload((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update product status.");
    } finally {
      setBusyId(null);
    }
  }

  const noProducts = !loading && !error && products.length === 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Catalog</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">Products</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone-500 sm:text-base">
            Keep product names, codes, units, and standard prices up to date.
          </p>
        </div>
        <Link href="/products/new" className="inline-flex min-h-10 w-fit items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2">
          <PackagePlus aria-hidden="true" className="size-4" /> Add product
        </Link>
      </header>

      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2"><AlertCircle aria-hidden="true" className="size-4 shrink-0" />{error}</span>
          <Button variant="secondary" onClick={() => setReload((value) => value + 1)}>Try again</Button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm shadow-stone-200/40" aria-label="Product list">
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <label className="relative block w-full sm:max-w-md">
            <span className="sr-only">Search products by name or code</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or code" className="pl-10" />
          </label>
          <label className="flex items-center gap-2 text-sm text-stone-500">
            <span className="whitespace-nowrap">Show</span>
            <select
              aria-label="Filter products by status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ProductStatusFilter)}
              className="min-h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            >
              {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>

        {loading ? (
          <div role="status" aria-label="Loading products" className="space-y-3 p-5">
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-orange-600" />
            <div className="space-y-3" aria-hidden="true">
              {[0, 1, 2].map((row) => <div key={row} className="h-14 animate-pulse rounded-xl bg-stone-100" />)}
            </div>
          </div>
        ) : noProducts ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><PackagePlus aria-hidden="true" className="size-5" /></span>
            <h2 className="mt-4 text-base font-semibold text-stone-900">{debouncedSearch ? "No matching products" : status === "active" ? "No active products yet" : "No products found"}</h2>
            <p className="mt-1 max-w-sm text-sm leading-6 text-stone-500">
              {debouncedSearch ? "Try another name or product code." : "Add a product to start building your catalog."}
            </p>
            {!debouncedSearch && status !== "inactive" && (
              <Link href="/products/new" className="mt-5 text-sm font-semibold text-orange-700 hover:text-orange-800">Add your first product</Link>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Product</th>
                    <th className="px-5 py-3.5 font-semibold">Code</th>
                    <th className="px-5 py-3.5 font-semibold">Unit</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Buying price</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Selling price</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-4 font-medium text-stone-900">{product.name}</td>
                      <td className="px-5 py-4 font-mono text-xs text-stone-600">{product.code}</td>
                      <td className="px-5 py-4 text-stone-600">{product.unit}</td>
                      <td className="px-5 py-4 text-right tabular-nums text-stone-600">{formatPrice(product.defaultBuyingPrice)}</td>
                      <td className="px-5 py-4 text-right tabular-nums text-stone-600">{formatPrice(product.defaultSellingPrice)}</td>
                      <td className="px-5 py-4"><Badge variant={product.isActive ? "active" : "inactive"}>{product.isActive ? "Active" : "Inactive"}</Badge></td>
                      <td className="px-5 py-4">
                        <ProductActions product={product} busy={busyId === product.id} onDeactivate={() => setPendingProduct(product)} onActivate={() => void updateActiveState(product, true)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-stone-100 md:hidden">
              {products.map((product) => (
                <li key={product.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-stone-900">{product.name}</p>
                      <p className="mt-1 font-mono text-xs text-stone-500">{product.code} <span className="font-sans">· {product.unit}</span></p>
                    </div>
                    <Badge variant={product.isActive ? "active" : "inactive"}>{product.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div><p className="text-stone-400">Buying</p><p className="mt-1 font-medium tabular-nums text-stone-700">{formatPrice(product.defaultBuyingPrice)}</p></div>
                    <div><p className="text-stone-400">Selling</p><p className="mt-1 font-medium tabular-nums text-stone-700">{formatPrice(product.defaultSellingPrice)}</p></div>
                  </div>
                  <ProductActions product={product} busy={busyId === product.id} onDeactivate={() => setPendingProduct(product)} onActivate={() => void updateActiveState(product, true)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <DeactivateProductDialog
        productName={pendingProduct?.name ?? null}
        pending={Boolean(pendingProduct && busyId === pendingProduct.id)}
        onCancel={() => setPendingProduct(null)}
        onConfirm={() => pendingProduct && void updateActiveState(pendingProduct, false)}
      />
    </div>
  );
}

function ProductActions({
  product,
  busy,
  onDeactivate,
  onActivate,
}: {
  product: ProductView;
  busy: boolean;
  onDeactivate: () => void;
  onActivate: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Link href={`/products/${product.id}/edit`} aria-label={`Edit ${product.name}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900">
        <Pencil aria-hidden="true" className="size-3.5" /> Edit
      </Link>
      {product.isActive ? (
        <Button variant="ghost" className="min-h-9 px-2.5 text-xs text-red-700 hover:bg-red-50" disabled={busy} onClick={onDeactivate}>Deactivate</Button>
      ) : (
        <Button variant="ghost" className="min-h-9 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50" disabled={busy} onClick={onActivate}>{busy ? "Activating…" : "Activate"}</Button>
      )}
    </div>
  );
}
