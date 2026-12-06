import { NextResponse } from "next/server";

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
  { params }: { params: Promise<{ storeId: string; categorySlug: string }> },
) {
  try {
    const { storeId, categorySlug } = await params;
    if (!storeId || !categorySlug) {
      return new NextResponse("Store id and category slug are required", { status: 400 });
    }

    const category = await prismadb.category.findUnique({
      where: { storeId_slug: { storeId, slug: categorySlug } },
      select: { id: true, name: true, slug: true, imageUrl: true, banner: true, updatedAt: true },
    });

    return NextResponse.json(category, { headers: corsHeaders });
  } catch (error) {
    console.log("[CATEGORY_BY_SLUG_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}
