import { Suspense } from "react";
import { ProductForm } from "@/components/forms/product-form";

type EditProductPageProps = {
  params: Promise<{ id: string }>;
};

export default function EditProductPage({ params }: EditProductPageProps) {
  return (
    <Suspense fallback={<div role="status" className="mx-auto max-w-3xl px-4 py-16 text-sm text-stone-500">Loading product…</div>}>
      <EditProductContent params={params} />
    </Suspense>
  );
}

async function EditProductContent({ params }: EditProductPageProps) {
  const { id } = await params;
  return <ProductForm mode="edit" productId={id} />;
}
