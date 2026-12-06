import { currentUser } from "@clerk/nextjs/server";

import {
  isStoreOwner,
  requireSessionStoreOwnerResponse,
  requireSessionStoreAccessResponse,
  requireSessionUserResponse,
} from "@/lib/api/admin-auth";
import { fail, send } from "@/lib/agent/proxy";
import { createInvite, isEmail, leaveStore, listMembers, normalizeEmail } from "@/lib/members";

type Ctx = { params: Promise<{ storeId: string }> };

/** Lists teammates & pending invites (owner or teammate). */
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { storeId } = await params;
    const access = await requireSessionStoreAccessResponse(storeId);
    if ("error" in access) return access.error;
    const [members, owner] = await Promise.all([
      listMembers(storeId),
      isStoreOwner(storeId, access.userId),
    ]);
    return send({ members, isOwner: owner });
  } catch (error) {
    console.log("[MEMBERS_GET]", error);
    return fail(500, "Something went wrong");
  }
}

/** Owner invites a teammate by email. Returns a one-time shareable link. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { storeId } = await params;
    const owner = await requireSessionStoreOwnerResponse(storeId);
    if ("error" in owner) return owner.error;

    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
    if (!isEmail(email)) return fail(400, "Enter a valid email address");

    const me = await currentUser();
    if (me?.emailAddresses.some((e) => normalizeEmail(e.emailAddress) === email)) {
      return fail(400, "That is your own email");
    }

    const res = await createInvite(storeId, email);
    if (!res.ok) return fail(409, "This person is already a teammate on this store");

    return send({ url: `${new URL(req.url).origin}/invite/${storeId}/${res.token}`, email: res.email });
  } catch (error) {
    console.log("[MEMBERS_POST]", error);
    return fail(500, "Something went wrong");
  }
}

/** Teammate voluntarily leaves the store. Owners cannot leave (transfer or delete instead). */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { storeId } = await params;
    const session = await requireSessionUserResponse();
    if ("error" in session) return session.error;

    if (await isStoreOwner(storeId, session.userId)) {
      return fail(400, "Store owners cannot leave. Transfer ownership or delete the store instead.");
    }

    const left = await leaveStore(storeId, session.userId);
    if (!left) return fail(404, "You are not a member of this store");
    return send({ ok: true });
  } catch (error) {
    console.log("[MEMBERS_LEAVE_DELETE]", error);
    return fail(500, "Something went wrong");
  }
}
