import prismadb from "@/lib/prismadb";

const SLUG_MAX = 80;

/** Converts a product or category name into a clean lowercase URL slug (e.g. "25 kVAR MPP" -> "25-kvar-mpp"). */
export function slugifyName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
  return base || "item";
}

function pickUnique(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; n < 10_000; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, SLUG_MAX - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, SLUG_MAX - 9)}-${Date.now().toString(36)}`;
}

/** Generates a unique product slug within `storeId`, excluding `excludeId` (for renames). */
export async function uniqueProductSlug(storeId: string, name: string, excludeId?: string): Promise<string> {
  const base = slugifyName(name);
  const rows = await prismadb.product.findMany({
    where: { storeId, slug: { startsWith: base }, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    select: { slug: true },
  });
  return pickUnique(base, new Set(rows.map((r) => r.slug)));
}

/** Generates a unique category slug within `storeId`, excluding `excludeId` (for renames). */
export async function uniqueCategorySlug(storeId: string, name: string, excludeId?: string): Promise<string> {
  const base = slugifyName(name);
  const rows = await prismadb.category.findMany({
    where: { storeId, slug: { startsWith: base }, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    select: { slug: true },
  });
  return pickUnique(base, new Set(rows.map((r) => r.slug)));
}
