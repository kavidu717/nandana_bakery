import { Types, type HydratedDocument } from "mongoose";
import { connectToDatabase } from "../lib/db/mongodb";
import {
  DuplicateProductCodeError,
  ProductNotFoundError,
} from "../lib/api/product-errors";
import Product, { type ProductRecord } from "../models/Product";
import type {
  ProductCreateInput,
  ProductUpdateInput,
} from "../validations/product.schema";

export type ProductView = {
  id: string;
  name: string;
  code: string;
  unit: string;
  defaultBuyingPrice: string;
  defaultSellingPrice: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductStatusFilter = "active" | "inactive" | "all";

type TimestampedProduct = HydratedDocument<ProductRecord> & {
  createdAt: Date;
  updatedAt: Date;
};

function toProductView(product: HydratedDocument<ProductRecord>): ProductView {
  const timestamped = product as TimestampedProduct;

  return {
    id: product._id.toString(),
    name: product.name,
    code: product.code,
    unit: product.unit,
    defaultBuyingPrice: product.defaultBuyingPrice.toString(),
    defaultSellingPrice: product.defaultSellingPrice.toString(),
    isActive: product.isActive,
    createdAt: timestamped.createdAt.toISOString(),
    updatedAt: timestamped.updatedAt.toISOString(),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function toDecimal128(value: string): Types.Decimal128 {
  return Types.Decimal128.fromString(value);
}

export async function listProducts(options: {
  search: string;
  status: ProductStatusFilter;
}): Promise<ProductView[]> {
  await connectToDatabase();

  const filter: Record<string, unknown> = {};
  if (options.status !== "all") filter.isActive = options.status === "active";

  const search = options.search.trim();
  if (search) {
    const searchRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: searchRegex }, { code: searchRegex }];
  }

  const products = await Product.find(filter).sort({ name: 1, code: 1 }).exec();
  return products.map(toProductView);
}

export async function getProduct(id: string): Promise<ProductView> {
  await connectToDatabase();
  const product = await Product.findById(id).exec();
  if (!product) throw new ProductNotFoundError();
  return toProductView(product);
}

export async function createProduct(input: ProductCreateInput): Promise<ProductView> {
  await connectToDatabase();

  if (await Product.exists({ code: input.code })) {
    throw new DuplicateProductCodeError();
  }

  try {
    const product = await Product.create({
      ...input,
      defaultBuyingPrice: toDecimal128(input.defaultBuyingPrice),
      defaultSellingPrice: toDecimal128(input.defaultSellingPrice),
    });
    return toProductView(product);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new DuplicateProductCodeError();
    throw error;
  }
}

export async function updateProduct(
  id: string,
  input: ProductUpdateInput,
): Promise<ProductView> {
  await connectToDatabase();

  const product = await Product.findById(id).exec();
  if (!product) throw new ProductNotFoundError();

  if (
    input.code &&
    (await Product.exists({ code: input.code, _id: { $ne: product._id } }))
  ) {
    throw new DuplicateProductCodeError();
  }

  if (input.defaultBuyingPrice !== undefined) {
    product.defaultBuyingPrice = toDecimal128(input.defaultBuyingPrice);
  }
  if (input.defaultSellingPrice !== undefined) {
    product.defaultSellingPrice = toDecimal128(input.defaultSellingPrice);
  }

  if (input.name !== undefined) product.name = input.name;
  if (input.code !== undefined) product.code = input.code;
  if (input.unit !== undefined) product.unit = input.unit;
  if (input.isActive !== undefined) product.isActive = input.isActive;

  try {
    await product.save();
    return toProductView(product);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new DuplicateProductCodeError();
    throw error;
  }
}
