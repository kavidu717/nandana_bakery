import { NextResponse } from "next/server";
import {
  productApiErrorResponse,
  readJson,
} from "../../../../lib/api/product-errors";
import { getProduct, updateProduct } from "../../../../services/product.service";
import { objectIdSchema } from "../../../../validations/common.schema";
import { ProductUpdateSchema } from "../../../../validations/product.schema";

type RouteContext = { params: Promise<{ id: string }> };

async function getValidatedId(context: RouteContext): Promise<string> {
  const { id } = await context.params;
  return objectIdSchema.parse(id);
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = await getValidatedId(context);
    const product = await getProduct(id);
    return NextResponse.json({ product });
  } catch (error) {
    return productApiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const id = await getValidatedId(context);
    const body = await readJson(request);
    const input = ProductUpdateSchema.parse(body);
    const product = await updateProduct(id, input);
    return NextResponse.json({ product });
  } catch (error) {
    return productApiErrorResponse(error);
  }
}
