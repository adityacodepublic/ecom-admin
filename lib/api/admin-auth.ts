import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { getUserId } from "@/lib/agent/context";
import prismadb from "@/lib/prismadb";
import { OrderError } from "@/lib/orders/errors";

/** True only when `userId` is the store owner (`Store.userId`). */
export async function isStoreOwner(storeId: string, userId: string): Promise<boolean> {
  if (!storeId || !userId) return false;
  const store = await prismadb.store.findFirst({ where: { id: storeId, userId }, select: { id: true } });
  return !!store;
}

/** True when `userId` is an accepted teammate of `storeId`. */
export async function isStoreMember(storeId: string, userId: string): Promise<boolean> {
  if (!storeId || !userId) return false;
  const member = await prismadb.storeMember.findFirst({ where: { storeId, userId }, select: { id: true } });
  return !!member;
}

/** True when `userId` is either the store owner or an accepted teammate. */
export async function hasStoreAccess(storeId: string, userId: string): Promise<boolean> {
  if (!storeId || !userId) return false;
  if (await isStoreOwner(storeId, userId)) return true;
  return isStoreMember(storeId, userId);
}

/**
 * Admin order/settings routes: checks via `getUserId()` (Clerk session or agent AsyncLocalStorage)
 * that the caller is signed in and has access to this store (owner or teammate). Throws OrderError.
 */
export async function requireStoreAccess(storeId: string): Promise<string> {
  const userId = await getUserId();
  if (!userId) throw new OrderError("UNAUTHENTICATED", "Sign in first");
  if (!(await hasStoreAccess(storeId, userId))) throw new OrderError("FORBIDDEN", "Not your store");
  return userId;
}

/**
 * Plain NextResponse admin routes: uses `getUserId()` (preserving the AsyncLocalStorage agent path)
 * and returns 401 when unauthenticated or 403 when caller has no access to the store.
 */
export async function requireStoreAccessResponse(
  storeId: string | undefined,
): Promise<{ userId: string } | { error: NextResponse }> {
  const userId = await getUserId();
  if (!userId) return { error: new NextResponse("Unauthenticated", { status: 401 }) };
  if (!storeId || !(await hasStoreAccess(storeId, userId))) {
    return { error: new NextResponse("Forbidden", { status: 403 }) };
  }
  return { userId };
}

/**
 * Clerk-session-only guard for routes that agents may never call (e.g. store creation or slug availability).
 */
export async function requireSessionUserResponse(): Promise<{ userId: string } | { error: NextResponse }> {
  const { userId } = await auth();
  if (!userId) return { error: new NextResponse("Unauthenticated", { status: 401 }) };
  return { userId };
}

/**
 * Clerk-session-only store access guard (owner or teammate) for store management routes.
 */
export async function requireSessionStoreAccessResponse(
  storeId: string | undefined,
): Promise<{ userId: string } | { error: NextResponse }> {
  const session = await requireSessionUserResponse();
  if ("error" in session) return session;
  if (!storeId || !(await hasStoreAccess(storeId, session.userId))) {
    return { error: new NextResponse("Forbidden", { status: 403 }) };
  }
  return session;
}

/**
 * Strict Clerk-session-only guard for the store OWNER only (teammates rejected with 403).
 * Used for: delete store, transfer ownership, and managing teammates.
 */
export async function requireSessionStoreOwnerResponse(
  storeId: string | undefined,
): Promise<{ userId: string } | { error: NextResponse }> {
  const session = await requireSessionUserResponse();
  if ("error" in session) return session;
  if (!storeId || !(await isStoreOwner(storeId, session.userId))) {
    return { error: new NextResponse("Forbidden", { status: 403 }) };
  }
  return session;
}

/**
 * True when the caller is signed in and has access to this store (browser session or agent proxy).
 * Never throws: no session (store front, scripts) simply means "public".
 */
export async function callerHasStoreAccess(storeId: string | undefined): Promise<boolean> {
  if (!storeId) return false;
  try {
    const userId = await getUserId();
    if (!userId) return false;
    return await hasStoreAccess(storeId, userId);
  } catch {
    return false;
  }
}

/**
 * Same check for server components (pages/layouts). Wrapped with React `cache()` so
 * `[storeId]/layout.tsx` and each dashboard `page.tsx` share one DB lookup per request.
 */
export const requireStoreAccessPage = cache(async (storeId: string): Promise<string> => {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  if (!(await hasStoreAccess(storeId, userId))) redirect("/");
  return userId;
});
