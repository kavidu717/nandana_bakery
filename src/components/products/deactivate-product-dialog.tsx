"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

type DeactivateProductDialogProps = {
  productName: string | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeactivateProductDialog({
  productName,
  pending,
  onCancel,
  onConfirm,
}: DeactivateProductDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (productName && !dialog.open) dialog.showModal();
    if (!productName && dialog.open) dialog.close();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [productName]);

  if (!productName) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="deactivate-product-title"
      aria-describedby="deactivate-product-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-stone-200 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-950/45"
    >
      <div className="p-6">
        <h2 id="deactivate-product-title" className="text-lg font-semibold">
          Deactivate product?
        </h2>
        <p id="deactivate-product-description" className="mt-2 text-sm leading-6 text-stone-600">
          <span className="font-medium text-stone-800">{productName}</span> will be hidden from
          active product lists. Historical stock and sales records will remain unchanged.
        </p>
        <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>
            {pending ? "Deactivating…" : "Deactivate product"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
