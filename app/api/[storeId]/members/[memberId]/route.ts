import { requireSessionStoreOwnerResponse } from "@/lib/api/admin-auth";
import { fail, send } from "@/lib/agent/proxy";
import { removeMember } from "@/lib/members";

type Ctx = { params: Promise<{ storeId: string; memberId: string }> };

/** Owner removes a teammate or revokes a pending invite. */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { storeId, memberId } = await params;
    const owner = await requireSessionStoreOwnerResponse(storeId);
    if ("error" in owner) return owner.error;

    const removed = await removeMember(storeId, memberId);
    if (!removed) return fail(404, "Member not found");
    return send({ ok: true });
  } catch (error) {
    console.log("[MEMBER_DELETE]", error);
    return fail(500, "Something went wrong");
  }
}
