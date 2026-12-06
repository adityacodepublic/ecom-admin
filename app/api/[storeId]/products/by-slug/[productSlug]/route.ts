import { NextResponse } from "next/server";

import { callerHasStoreAccess } from "@/lib/api/admin-auth";
import prismadb from "@/lib/prismadb";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ storeId: string; productSlug: string }> },
) {
  try {
    const { storeId, productSlug } = await params;
    if (!storeId || !productSlug) {
      return new NextResponse("Store id and product slug are required", { status: 400 });
    }

    const owner = await callerHasStoreAccess(storeId);
    const product = await prismadb.product.findFirst({
      where: {
        storeId,
        slug: productSlug,
        ...(owner ? {} : { isArchived: false }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        quantity: true,
        maxQuantity: true,
        description: true,
        updatedAt: true,
        images: {
          orderBy: { order: "asc" },
          select: { url: true, order: true },
        },
        category: {
          select: { id: true, name: true, slug: true },
        },
        filteritems: {
          select: {
            value: {
              select: {
                value: true,
                unit: true,
                filter: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json(product, { headers: corsHeaders });
  } catch (error) {
    console.log("[PRODUCT_BY_SLUG_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}
