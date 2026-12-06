CREATE TABLE IF NOT EXISTS "StoreMember" (
  "id" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "userId" TEXT,
  "tokenHash" TEXT,
  "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acceptedAt" TIMESTAMP(3),
  CONSTRAINT "StoreMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "StoreMember_storeId_email_key" ON "StoreMember"("storeId", "email");
CREATE INDEX IF NOT EXISTS "StoreMember_userId_idx" ON "StoreMember"("userId");
CREATE INDEX IF NOT EXISTS "StoreMember_storeId_idx" ON "StoreMember"("storeId");
