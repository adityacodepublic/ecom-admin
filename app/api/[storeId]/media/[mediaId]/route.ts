import { NextResponse } from "next/server";

import prismadb from "@/lib/prismadb";
import { requireStoreAccessResponse } from "@/lib/api/admin-auth";
import { MEDIA_ALT_MAX } from "@/lib/media";
import { fileStillReferenced, getUsage } from "@/lib/media-usage";
import { destroyImage } from "@/lib/cloudinary";

// Update an image's alt text (trimmed, max 200 chars; empty string stores null).
export async function PATCH(req: Request, { params }: { params: Promise<{ storeId: string; mediaId: string }> }) {
  try {
    const { storeId, mediaId } = await params;
    const owner = await requireStoreAccessResponse(storeId);
    if ("error" in owner) return owner.error;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new NextResponse("Invalid JSON", { status: 400 });
    }

    const rawAlt = (body as { alt?: unknown } | null)?.alt;
    if (rawAlt !== null && typeof rawAlt !== "string") {
      return new NextResponse("alt must be a string or null", { status: 400 });
    }

    const trimmed = typeof rawAlt === "string" ? rawAlt.trim() : "";
    if (trimmed.length > MEDIA_ALT_MAX) {
      return new NextResponse(`Alt text must be ${MEDIA_ALT_MAX} characters or less`, { status: 400 });
    }
    const alt = trimmed || null;

    const existing = await prismadb.mediaImage.findFirst({
      where: { id: mediaId, storeId },
      select: { id: true },
    });
    if (!existing) return new NextResponse("Not found", { status: 404 });

    const updated = await prismadb.mediaImage.update({
      where: { id: existing.id },
      data: { alt },
      select: { id: true, url: true, publicId: true, source: true, name: true, alt: true, createdAt: true },
    });

    return NextResponse.json({
      id: updated.id,
      url: updated.url,
      publicId: updated.publicId,
      source: updated.source === "url" ? "url" : "upload",
      name: updated.name,
      alt: updated.alt,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.log("[MEDIA_PATCH]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// Delete an UNUSED image. Used images are refused with the list of places (409).
export async function DELETE(_req: Request, { params }: { params: Promise<{ storeId: string; mediaId: string }> }) {
  try {
    const { storeId, mediaId } = await params;
    const owner = await requireStoreAccessResponse(storeId);
    if ("error" in owner) return owner.error;

    const media = await prismadb.mediaImage.findFirst({ where: { id: mediaId, storeId } });
    if (!media) return new NextResponse("Not found", { status: 404 });

    const usedIn = (await getUsage(storeId, [media.url])).get(media.url) ?? [];
    if (usedIn.length > 0) {
      return NextResponse.json({ error: "This image is still used", usedIn }, { status: 409 });
    }

    // Only a file we uploaded (source "upload" with a public id) is deleted in Cloudinary.
    // If Cloudinary fails, keep the row so we do not lose track of the file.
    // Also keep the file when anything in ANY other store still points at it (shared file).
    if (media.source === "upload" && media.publicId && !(await fileStillReferenced(prismadb, media))) {
      try {
        await destroyImage(media.publicId);
      } catch (e) {
        console.log("[MEDIA_DESTROY]", e);
        return NextResponse.json({ error: "Could not delete the file in Cloudinary. Try again." }, { status: 502 });
      }
    }
    await prismadb.mediaImage.deleteMany({ where: { id: mediaId, storeId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.log("[MEDIA_DELETE]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}
