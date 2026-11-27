import type { ProductView } from "../services/product.service";

export type DailySaleLine = {
  productId: string;
  productName: string;
  quantity: string;
  buyingPrice: string;
  sellingPrice: string;
};

type ProductResponse = { products?: ProductView[]; error?: string };

export async function loadActiveSaleProducts(
  search: string,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<ProductView[]> {
  const query = new URLSearchParams({ status: "active", search });
  const response = await fetcher(`/api/products?${query}`, { cache: "no-store", signal });
  const body = await response.json() as ProductResponse;
  if (!response.ok) throw new Error(body.error ?? "Could not load active products.");
  return (body.products ?? []).filter((product) => product.isActive);
}

export function createDailySaleLine(product: ProductView): DailySaleLine {
  return {
    productId: product.id,
    productName: product.name,
    quantity: "1",
    buyingPrice: product.defaultBuyingPrice,
    sellingPrice: product.defaultSellingPrice,
  };
}

export function addOrMergeSaleProduct(lines: readonly DailySaleLine[], product: ProductView): DailySaleLine[] {
  const existing = lines.find((line) => line.productId === product.id);
  if (!existing) return [...lines, createDailySaleLine(product)];

  const quantity = Number(existing.quantity);
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity >= Number.MAX_SAFE_INTEGER) return [...lines];
  return lines.map((line) => line.productId === product.id ? { ...line, quantity: String(quantity + 1) } : line);
}

export function updateSaleLinePrice(
  line: DailySaleLine,
  field: "buyingPrice" | "sellingPrice",
  value: string,
): DailySaleLine {
  return { ...line, [field]: value };
}
