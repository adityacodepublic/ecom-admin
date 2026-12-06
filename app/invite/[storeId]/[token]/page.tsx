import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";

import { hasStoreAccess } from "@/lib/api/admin-auth";
import { maskEmail, normalizeEmail, previewInvite } from "@/lib/members";

import { AcceptInviteModal } from "./accept-invite-modal";

/** The page an invited teammate opens from the link. Clerk middleware requires sign-in and returns here. */
const InvitePage = async ({ params }: { params: Promise<{ storeId: string; token: string }> }) => {
  const { storeId, token } = await params;
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();

  if (await hasStoreAccess(storeId, userId)) redirect(`/${storeId}`);

  const preview = await previewInvite(storeId, token);
  if (preview.status !== "ok") {
    return <AcceptInviteModal state={{ kind: preview.status }} storeId={storeId} token={token} />;
  }

  const user = await currentUser();
  const mine = (user?.emailAddresses ?? [])
    .filter((e) => e.verification?.status === "verified")
    .map((e) => normalizeEmail(e.emailAddress));

  if (!mine.includes(preview.email)) {
    return (
      <AcceptInviteModal
        state={{ kind: "wrong_account", email: maskEmail(preview.email) }}
        storeId={storeId}
        token={token}
      />
    );
  }

  return <AcceptInviteModal state={{ kind: "ok", storeName: preview.storeName }} storeId={storeId} token={token} />;
};

export default InvitePage;
