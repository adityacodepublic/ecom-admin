-- Optional alt text for images in the store's media library (copied into new billboard slides).
-- Rollback: ALTER TABLE "MediaImage" DROP COLUMN IF EXISTS "alt";
ALTER TABLE "MediaImage" ADD COLUMN IF NOT EXISTS "alt" TEXT;
