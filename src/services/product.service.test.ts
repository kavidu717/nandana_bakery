import { beforeEach, describe, expect, it, vi } from "vitest";
import Product from "../models/Product";
import { connectToDatabase } from "../lib/db/mongodb";
import {
  createProduct,
  listProducts,
  updateProduct,
} from "./product.service";
import { DuplicateProductCodeError } from "../lib/api/product-errors";

vi.mock("../lib/db/mongodb", () => ({
  connectToDatabase: vi.fn(),
}));

vi.mock("../models/Product", () => ({
  default: {
    find: vi.fn(),
    findById: vi.fn(),
    exists: vi.fn(),
    create: vi.fn(),
  },
}));

const productId = "507f1f77bcf86cd799439011";

function makeProduct(overrides: Record<string, unknown> = {}) {
  return {
    _id: { toString: () => productId },
    name: "Fish Bun",
    code: "FB-01",
    unit: "piece",
    defaultBuyingPrice: { toString: () => "12.30" },
    defaultSellingPrice: { toString: () => "18.50" },
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("Product service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("filters active products and safely escapes search text", async () => {
    const product = makeProduct();
    const exec = vi.fn().mockResolvedValue([product]);
    const sort = vi.fn().mockReturnValue({ exec });
    vi.mocked(Product.find).mockReturnValue({ sort } as never);

    const result = await listProducts({ search: "bun.*", status: "active" });

    expect(connectToDatabase).toHaveBeenCalledOnce();
    expect(Product.find).toHaveBeenCalledWith({
      isActive: true,
      $or: [{ name: /bun\.\*/i }, { code: /bun\.\*/i }],
    });
    expect(result[0]).toMatchObject({
      id: productId,
      defaultBuyingPrice: "12.30",
      defaultSellingPrice: "18.50",
    });
  });

  it("uses no active filter when all products are requested", async () => {
    const exec = vi.fn().mockResolvedValue([]);
    const sort = vi.fn().mockReturnValue({ exec });
    vi.mocked(Product.find).mockReturnValue({ sort } as never);

    await listProducts({ search: "", status: "all" });

    expect(Product.find).toHaveBeenCalledWith({});
  });

  it("stores prices as Decimal128 and maps them back to decimal strings", async () => {
    vi.mocked(Product.exists).mockResolvedValue(null as never);
    vi.mocked(Product.create).mockResolvedValue(makeProduct() as never);

    const result = await createProduct({
      name: "Fish Bun",
      code: "FB-01",
      unit: "piece",
      defaultBuyingPrice: "12.30",
      defaultSellingPrice: "18.50",
      isActive: true,
    });

    const savedInput = vi.mocked(Product.create).mock.calls[0][0] as {
      defaultBuyingPrice: { toString: () => string };
      defaultSellingPrice: { toString: () => string };
    };
    expect(savedInput.defaultBuyingPrice.toString()).toBe("12.30");
    expect(savedInput.defaultSellingPrice.toString()).toBe("18.50");
    expect(result.defaultSellingPrice).toBe("18.50");
  });

  it("turns duplicate code index errors into a conflict error", async () => {
    vi.mocked(Product.exists).mockResolvedValue(null as never);
    vi.mocked(Product.create).mockRejectedValue({ code: 11000 });

    await expect(createProduct({
      name: "Fish Bun",
      code: "FB-01",
      unit: "piece",
      defaultBuyingPrice: "12.30",
      defaultSellingPrice: "18.50",
      isActive: true,
    })).rejects.toBeInstanceOf(DuplicateProductCodeError);
  });

  it("allows deactivation without touching historical stock or sale models", async () => {
    const product = makeProduct();
    vi.mocked(Product.findById).mockReturnValue({
      exec: vi.fn().mockResolvedValue(product),
    } as never);

    const result = await updateProduct(productId, { isActive: false });

    expect(product.save).toHaveBeenCalledOnce();
    expect(result.isActive).toBe(false);
    expect(Product.exists).not.toHaveBeenCalled();
  });
});
