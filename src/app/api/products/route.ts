import { NextResponse } from "next/server";
import {
  productApiErrorResponse,
  readJson,
} from "../../../lib/api/product-errors";
import {
  createProduct,
  listProducts,
  type ProductStatusFilter,
} from "../../../services/product.service";
import { ProductCreateSchema } from "../../../validations/product.schema";

const productStatuses = new Set<ProductStatusFilter>([
  "active",
  "inactive",
  "all",
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const search = url.searchParams.get("search") ?? "";
  const statusValue = url.searchParams.get("status") ?? "active";

  if (search.length > 100) {
    return NextResponse.json(
      { error: "Search must be 100 characters or fewer." },
      { status: 400 },
    );
  }

  if (!productStatuses.has(statusValue as ProductStatusFilter)) {
    return NextResponse.json(
      { error: "Status must be active, inactive, or all." },
      { status: 400 },
    );
  }

  try {
    const products = await listProducts({
      search,
      status: statusValue as ProductStatusFilter,
    });
    return NextResponse.json({ products });
  } catch (error) {
    return productApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const input = ProductCreateSchema.parse(body);
    const product = await createProduct(input);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return productApiErrorResponse(error);
  }
}
