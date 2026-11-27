"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { ProductCreateSchema, ProductUpdateSchema } from "@/validations/product.schema";
import type { ProductView } from "@/services/product.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ProductFormProps = {
  mode: "create" | "edit";
  productId?: string;
};

type FormValues = {
  name: string;
  code: string;
  unit: string;
  defaultBuyingPrice: string;
  defaultSellingPrice: string;
};

type ApiError = { error?: string };

const emptyValues: FormValues = {
  name: "",
  code: "",
  unit: "",
  defaultBuyingPrice: "",
  defaultSellingPrice: "",
};

const fields: { name: keyof FormValues; label: string; type?: string; hint?: string }[] = [
  { name: "name", label: "Product name" },
  { name: "code", label: "Product code", hint: "Codes are saved in uppercase." },
  { name: "unit", label: "Unit", hint: "Enter the unit used for this product." },
  { name: "defaultBuyingPrice", label: "Default buying price", type: "text", hint: "Use up to two decimal places." },
  { name: "defaultSellingPrice", label: "Default selling price", type: "text", hint: "Use up to two decimal places." },
];

export function ProductForm({ mode, productId }: ProductFormProps) {
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormValues, string>>>({});

  useEffect(() => {
    if (mode !== "edit" || !productId) return;
    const controller = new AbortController();

    async function loadProduct() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/products/${productId}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json() as { product?: ProductView; error?: string };
        if (!response.ok || !body.product) throw new Error(body.error ?? "Could not load product.");
        setValues({
          name: body.product.name,
          code: body.product.code,
          unit: body.product.unit,
          defaultBuyingPrice: body.product.defaultBuyingPrice,
          defaultSellingPrice: body.product.defaultSellingPrice,
        });
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Could not load product.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadProduct();
    return () => controller.abort();
  }, [mode, productId]);

  function setField(name: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setError("");
    setSuccess("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setFieldErrors({});

    const schema = mode === "create" ? ProductCreateSchema : ProductUpdateSchema;
    const result = schema.safeParse(values);
    if (!result.success) {
      const nextErrors: Partial<Record<keyof FormValues, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && key in values && !nextErrors[key as keyof FormValues]) {
          nextErrors[key as keyof FormValues] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setError("Please check the fields below.");
      return;
    }

    if (mode === "edit" && !productId) {
      setError("The product identifier is missing.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(mode === "create" ? "/api/products" : `/api/products/${productId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });
      const body = await response.json() as ApiError;
      if (!response.ok) throw new Error(body.error ?? "Could not save product.");
      setSuccess(mode === "create" ? "Product created successfully." : "Product changes saved successfully.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div role="status" className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-16 text-sm text-stone-500"><LoaderCircle aria-hidden="true" className="size-5 animate-spin text-orange-600" />Loading product…</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header>
        <p className="text-sm font-medium uppercase tracking-[0.12em] text-orange-700">Product catalog</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">{mode === "create" ? "Add product" : "Edit product"}</h1>
        <p className="mt-2 text-sm leading-6 text-stone-500">Enter the details that will identify this product in your catalog.</p>
      </header>

      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertCircle aria-hidden="true" className="size-4 shrink-0" />{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}

      <form onSubmit={handleSubmit} noValidate className="space-y-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-stone-200/40 sm:p-7">
        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          {fields.map(({ name, label, type, hint }) => (
            <div key={name} className={name === "name" || name === "unit" ? "sm:col-span-2" : ""}>
              <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-stone-700">{label}<span aria-hidden="true" className="ml-1 text-red-600">*</span></label>
              <Input
                id={name}
                name={name}
                type={type ?? "text"}
                inputMode={name.includes("Price") ? "decimal" : undefined}
                autoComplete={name === "name" ? "off" : undefined}
                value={values[name]}
                onChange={(event) => setField(name, event.target.value)}
                aria-invalid={Boolean(fieldErrors[name])}
                aria-describedby={fieldErrors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined}
                disabled={saving}
              />
              {fieldErrors[name] ? <p id={`${name}-error`} className="mt-1.5 text-xs text-red-700">{fieldErrors[name]}</p> : hint ? <p id={`${name}-hint`} className="mt-1.5 text-xs text-stone-400">{hint}</p> : null}
            </div>
          ))}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-stone-100 pt-5 sm:flex-row sm:justify-end">
          <Link href="/products" className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100">Back to products</Link>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : mode === "create" ? "Create product" : "Save changes"}</Button>
        </div>
      </form>
    </div>
  );
}
