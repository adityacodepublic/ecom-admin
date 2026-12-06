import { auth, currentUser } from "@clerk/nextjs/server";

import { fail, send } from "@/lib/agent/proxy";
import { acceptInvite } from "@/lib/members";

type Ctx = { params: Promise<{ storeId: string; token: string }> };

const MESSAGES = {
  invalid: "This invite link is no longer valid.",
  expired: "This invite link has expired. Ask the store owner for a new one.",
  wrong_account: "Sign in with the invited email address to accept.",
  already_member: "You already have access to this store.",
} as const;

export async function POST(_req: Request, { params }: Ctx) {
  try {
    const { storeId, token } = await params;
    const { userId } = await auth();
    if (!userId) return fail(401, "Sign in first");

    const user = await currentUser();
    const verified = (user?.emailAddresses ?? [])
      .filter((e) => e.verification?.status === "verified")
      .map((e) => e.emailAddress);

    const res = await acceptInvite(storeId, token, userId, verified);
    if (!res.ok) {
      const status = res.reason === "wrong_account" ? 403 : res.reason === "already_member" ? 409 : 410;
      return fail(status, MESSAGES[res.reason]);
    }
    return send({ ok: true, storeId });
  } catch (error) {
    console.log("[INVITE_ACCEPT_POST]", error);
    return fail(500, "Something went wrong");
  }
}
