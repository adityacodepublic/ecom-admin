import { requireStoreAccess } from "@/lib/api/admin-auth";
import { errorResponse, json, readBody } from "@/lib/api/http";
import { OrderError } from "@/lib/orders/errors";
import prismadb from "@/lib/prismadb";
import { mergeSeoSettings, parseSeoSettings, seoPatchSchema } from "@/lib/seo-settings";
import { revalidateStoreInfo } from "@/lib/store-revalidate";
import { readSettings, updateSettingsPart } from "@/lib/store-settings";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ storeId: string }> };

/** Owner or teammate: read per-page SEO settings for home and custom pages. */
export async function GET(_req: Request, { params }: Params) {
  try {
    const { storeId } = await params;
    await requireStoreAccess(storeId);
    const settings = await readSettings(storeId);
    if (settings === null) throw new OrderError("STORE_NOT_FOUND", "Store not found");
    return json({ seo: parseSeoSettings(settings) });
  } catch (error) {
    return errorResponse(error, "STORE_SEO_GET");
  }
}

/** Owner or teammate: update per-page SEO settings under `Store.settings.seo` and revalidate store info. */
export async function PATCH(req: Request, { params }: Params) {
  try {
    const { storeId } = await params;
    await requireStoreAccess(storeId);
    const body = await readBody(req, seoPatchSchema);
    const seo = await updateSettingsPart(storeId, "seo", (current) => mergeSeoSettings(current, body));
    if (!seo) throw new OrderError("STORE_NOT_FOUND", "Store not found");
    const store = await prismadb.store.findUnique({ where: { id: storeId }, select: { slug: true } });
    if (store?.slug) revalidateStoreInfo(store.slug);
    return json({ seo: parseSeoSettings({ seo }) });
  } catch (error) {
    return errorResponse(error, "STORE_SEO_PATCH");
  }
}
