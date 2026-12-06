import { NextResponse } from "next/server";
import { requireStoreAccessResponse } from "@/lib/api/admin-auth";

/**
 * @deprecated Use `requireStoreAccessResponse` from `@/lib/api/admin-auth` directly.
 * Every media/users route checks that the caller is signed in and owns the store.
 * Returns an error response (401/403), or null if fine.
 */
export async function checkStoreOwner(storeId: string): Promise<NextResponse | null> {
  const owner = await requireStoreAccessResponse(storeId);
  return "error" in owner ? owner.error : null;
}
