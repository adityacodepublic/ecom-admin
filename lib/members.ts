import crypto from "crypto";
import { Prisma } from "@prisma/client";

import prismadb from "@/lib/prismadb";
import { createToken, hashToken } from "@/lib/agent/token";
import { isEmail, maskEmail, normalizeEmail } from "@/lib/transfer";

export { isEmail, maskEmail, normalizeEmail };

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const sameHash = (a: string, b: string) => {
  const x = new Uint8Array(Buffer.from(a));
  const y = new Uint8Array(Buffer.from(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const isExpired = (invitedAt: Date, now = Date.now()) => now - invitedAt.getTime() > INVITE_TTL_MS;

export type MemberSummary = {
  id: string;
  email: string;
  status: "active" | "pending" | "expired";
  invitedAt: string;
  acceptedAt: string | null;
};

/** Lists all teammates and pending invites for a store, newest first. Never returns token hashes. */
export async function listMembers(storeId: string): Promise<MemberSummary[]> {
  const rows = await prismadb.storeMember.findMany({
    where: { storeId },
    orderBy: { invitedAt: "desc" },
    select: { id: true, email: true, userId: true, invitedAt: true, acceptedAt: true },
  });
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    status: r.userId ? "active" : isExpired(r.invitedAt) ? "expired" : "pending",
    invitedAt: r.invitedAt.toISOString(),
    acceptedAt: r.acceptedAt ? r.acceptedAt.toISOString() : null,
  }));
}

export type CreateInviteResult =
  | { ok: true; token: string; email: string }
  | { ok: false; reason: "already_member" };

/**
 * Creates (or refreshes an unaccepted) invite for `email`. Returns the one-time token.
 * Rejects if `email` is already an active teammate of this store.
 */
export async function createInvite(storeId: string, rawEmail: string): Promise<CreateInviteResult> {
  const email = normalizeEmail(rawEmail);
  const existing = await prismadb.storeMember.findUnique({
    where: { storeId_email: { storeId, email } },
    select: { id: true, userId: true },
  });
  if (existing?.userId) return { ok: false, reason: "already_member" };

  const token = createToken();
  const tokenHash = hashToken(token);
  const invitedAt = new Date();

  if (existing) {
    await prismadb.storeMember.update({
      where: { id: existing.id },
      data: { tokenHash, invitedAt },
    });
  } else {
    await prismadb.storeMember.create({
      data: { storeId, email, tokenHash, invitedAt },
    });
  }

  return { ok: true, token, email };
}

/** Owner removes a teammate or revokes a pending invite. */
export async function removeMember(storeId: string, memberId: string): Promise<boolean> {
  const res = await prismadb.storeMember.deleteMany({
    where: { id: memberId, storeId },
  });
  return res.count > 0;
}

/** Teammate leaves a store voluntarily. */
export async function leaveStore(storeId: string, userId: string): Promise<boolean> {
  const res = await prismadb.storeMember.deleteMany({
    where: { storeId, userId },
  });
  return res.count > 0;
}

export type InvitePreview =
  | { status: "invalid" }
  | { status: "expired" }
  | { status: "ok"; storeName: string; email: string };

/** What the invitee's page shows. Same "invalid" answer for missing store, missing invite, or wrong token. */
export async function previewInvite(storeId: string, token: string): Promise<InvitePreview> {
  const hashed = hashToken(token);
  const member = await prismadb.storeMember.findFirst({
    where: { storeId, tokenHash: hashed, userId: null },
    select: { email: true, tokenHash: true, invitedAt: true, store: { select: { name: true } } },
  });
  if (!member || !member.tokenHash || !sameHash(member.tokenHash, hashed)) return { status: "invalid" };
  if (isExpired(member.invitedAt)) return { status: "expired" };
  return { status: "ok", storeName: member.store.name, email: member.email };
}

export type AcceptInviteResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "expired" | "wrong_account" | "already_member" };

/**
 * Accepts a pending teammate invite under a row lock: checks token, expiry, and that the signed-in
 * user has the invited email VERIFIED, then links `userId` and clears `tokenHash`.
 */
export async function acceptInvite(
  storeId: string,
  token: string,
  userId: string,
  verifiedEmails: string[],
): Promise<AcceptInviteResult> {
  const hashed = hashToken(token);
  return prismadb.$transaction(
    async (tx): Promise<AcceptInviteResult> => {
      const store = await tx.store.findUnique({ where: { id: storeId }, select: { userId: true } });
      if (!store) return { ok: false, reason: "invalid" };
      if (store.userId === userId) return { ok: false, reason: "already_member" };

      const rows = await tx.$queryRaw<
        { id: string; email: string; userId: string | null; tokenHash: string | null; invitedAt: Date }[]
      >(
        Prisma.sql`SELECT "id", "email", "userId", "tokenHash", "invitedAt" FROM "StoreMember" WHERE "storeId" = ${storeId} AND "tokenHash" = ${hashed} FOR UPDATE`,
      );
      const row = rows[0];
      if (!row || !row.tokenHash || !sameHash(row.tokenHash, hashed)) return { ok: false, reason: "invalid" };
      if (row.userId) return { ok: false, reason: "already_member" };
      if (isExpired(row.invitedAt)) return { ok: false, reason: "expired" };
      if (!verifiedEmails.map(normalizeEmail).includes(row.email)) return { ok: false, reason: "wrong_account" };

      await tx.storeMember.update({
        where: { id: row.id },
        data: { userId, tokenHash: null, acceptedAt: new Date() },
      });
      return { ok: true };
    },
    { maxWait: 5000, timeout: 10000 },
  );
}
