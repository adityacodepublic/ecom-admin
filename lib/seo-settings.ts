import { z } from "zod";

import { CUSTOM_PAGES_MAX, normalizeRoute, routeProblem } from "@/lib/home-layout";
import { settingsPart } from "@/lib/store-settings";

export const SEO_TITLE_MAX = 120;
export const SEO_DESCRIPTION_MAX = 300;
export const SEO_OG_IMAGE_MAX = 2000;

export interface PageSeo {
  title?: string;
  description?: string;
  ogImage?: string;
}

export interface StoreSeoSettings {
  home?: PageSeo;
  pages?: Record<string, PageSeo>;
}

export function isValidSeoImageUrl(value: string): boolean {
  if (!value) return true;
  if (value.length > SEO_OG_IMAGE_MAX || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export const seoTitleSchema = z
  .string()
  .trim()
  .max(SEO_TITLE_MAX, `Title must be ${SEO_TITLE_MAX} characters or less`);

export const seoDescriptionSchema = z
  .string()
  .trim()
  .max(SEO_DESCRIPTION_MAX, `Meta description must be ${SEO_DESCRIPTION_MAX} characters or less`);

export const seoOgImageSchema = z
  .string()
  .trim()
  .max(SEO_OG_IMAGE_MAX, `Social image URL must be ${SEO_OG_IMAGE_MAX} characters or less`)
  .refine(isValidSeoImageUrl, "Social image must be a valid http or https URL");

export const pageSeoInputSchema = z
  .object({
    title: seoTitleSchema.optional(),
    description: seoDescriptionSchema.optional(),
    ogImage: seoOgImageSchema.optional(),
  })
  .strict();

const routeKeySchema = z.string().superRefine((raw, ctx) => {
  const problem = routeProblem(normalizeRoute(raw));
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});

export const seoPatchSchema = z
  .object({
    home: pageSeoInputSchema.nullable().optional(),
    pages: z
      .record(routeKeySchema, pageSeoInputSchema.nullable())
      .refine((pages) => Object.keys(pages).length <= CUSTOM_PAGES_MAX, `At most ${CUSTOM_PAGES_MAX} custom pages can be updated at once`)
      .optional(),
  })
  .strict()
  .refine((v) => v.home !== undefined || v.pages !== undefined, "Provide home or pages SEO settings to update");

export type SeoPatch = z.infer<typeof seoPatchSchema>;

function normalizePageSeo(raw: unknown): PageSeo | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: PageSeo = {};

  if (typeof obj.title === "string") {
    const title = obj.title.trim().slice(0, SEO_TITLE_MAX);
    if (title) out.title = title;
  }
  if (typeof obj.description === "string") {
    const description = obj.description.trim().slice(0, SEO_DESCRIPTION_MAX);
    if (description) out.description = description;
  }
  if (typeof obj.ogImage === "string") {
    const ogImage = obj.ogImage.trim();
    if (ogImage && isValidSeoImageUrl(ogImage)) out.ogImage = ogImage;
  }

  return out.title || out.description || out.ogImage ? out : undefined;
}

/** Normalizes a raw `seo` object (e.g. `settings.seo`) into a clean StoreSeoSettings object. */
export function normalizeSeoSettings(raw: unknown): StoreSeoSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const result: StoreSeoSettings = {};

  const home = normalizePageSeo(obj.home);
  if (home) result.home = home;

  if (obj.pages && typeof obj.pages === "object" && !Array.isArray(obj.pages)) {
    const pages: Record<string, PageSeo> = {};
    for (const [rawRoute, rawValue] of Object.entries(obj.pages as Record<string, unknown>)) {
      const route = normalizeRoute(rawRoute);
      if (!route || routeProblem(route)) continue;
      const page = normalizePageSeo(rawValue);
      if (page) pages[route] = page;
    }
    if (Object.keys(pages).length > 0) result.pages = pages;
  }

  return result;
}

/** Reads and normalizes `Store.settings.seo`. */
export function parseSeoSettings(settings: unknown): StoreSeoSettings {
  return normalizeSeoSettings(settingsPart(settings, "seo"));
}

/** Merges a validated PATCH payload into the current `settings.seo` value. */
export function mergeSeoSettings(current: unknown, patch: SeoPatch): StoreSeoSettings {
  const prev = normalizeSeoSettings(current);
  const next: StoreSeoSettings = {};

  if (patch.home !== undefined) {
    if (patch.home !== null) {
      const mergedHome = normalizePageSeo({ ...prev.home, ...patch.home });
      if (mergedHome) next.home = mergedHome;
    }
  } else if (prev.home) {
    next.home = prev.home;
  }

  const nextPages: Record<string, PageSeo> = { ...(prev.pages ?? {}) };
  if (patch.pages !== undefined) {
    for (const [rawRoute, value] of Object.entries(patch.pages)) {
      const route = normalizeRoute(rawRoute);
      if (!route) continue;
      if (value === null) {
        delete nextPages[route];
      } else {
        const merged = normalizePageSeo({ ...nextPages[route], ...value });
        if (merged) nextPages[route] = merged;
        else delete nextPages[route];
      }
    }
  }
  if (Object.keys(nextPages).length > 0) {
    next.pages = nextPages;
  }

  return next;
}
