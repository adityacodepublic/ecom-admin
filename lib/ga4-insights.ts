import crypto from "crypto";

import prismadb from "@/lib/prismadb";
import { settingsPart, updateSettingsPart } from "@/lib/store-settings";
import type { Breakdown, DeviceRow, VisitorData } from "@/lib/clarity-insights";

/**
 * Visitor numbers for the dashboard from the platform's shared GA4 property (Google Analytics Data API v1).
 * Filters GA4 reports per store by custom domain (`hostName`) and/or path prefix (`/<slug>`).
 * Cached in Store.settings.ga4Insights and refreshed at most every 2 hours per store.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
export const GA4_REFRESH_HOURS = 2;
const RETRY_AFTER_FAILURE_MINUTES = 15;
const CLAIM_MINUTES = 2;
const DAYS = 30;
const TOP = 5;
const MANY = 30;
const HOUR = 60 * 60 * 1000;

type Ga4Config = { propertyId: string; clientEmail: string; privateKey: string };

function readGa4Config(): Ga4Config | null {
  const propertyId = process.env.GA4_PROPERTY_ID?.trim().replace(/^properties\//, "");
  const clientEmail = process.env.GA4_CLIENT_EMAIL?.trim();
  const rawKey = process.env.GA4_PRIVATE_KEY?.trim();
  if (!propertyId || !clientEmail || !rawKey) return null;
  const privateKey = rawKey.replace(/\\n/g, "\n");
  return { propertyId, clientEmail, privateKey };
}

export const isGa4Configured = () => readGa4Config() !== null;

// ---- Google OAuth2 Service Account JWT (zero external dependencies)

let cachedToken: { token: string; expiresAt: number } | null = null;

const b64url = (input: string) => Buffer.from(input).toString("base64url");

async function getAccessToken(cfg: Ga4Config): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto.createSign("RSA-SHA256").update(signingInput).sign(cfg.privateKey, "base64url");
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error_description?: string } | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || `Google auth failed (${res.status})`);
  }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

// ---- GA4 Data API runReport

type GaRow = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
type GaReport = { rows?: GaRow[]; error?: { message?: string } };

async function runReport(cfg: Ga4Config, token: string, body: Record<string, unknown>): Promise<GaRow[]> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(cfg.propertyId)}:runReport`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as GaReport | null;
  if (!res.ok) {
    throw new Error(data?.error?.message || `GA4 API error (${res.status})`);
  }
  return Array.isArray(data?.rows) ? data.rows : [];
}

function platformStoreHost(): string | null {
  const raw = process.env.NEXT_PUBLIC_STORE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Strictly isolates one store's traffic in the shared GA4 property:
 * - Path-based traffic (`/<slug>` or `/<slug>/...`) is restricted to the platform storefront host so a custom page
 *   on another store's custom domain with the same name can never leak into this store.
 * - Custom-domain traffic matches `hostName == customDomain` (case-insensitive).
 */
function storeFilter(slug: string, customDomain: string | null) {
  const pathMatch = {
    orGroup: {
      expressions: [
        { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: `/${slug}/` } } },
        { filter: { fieldName: "pagePath", stringFilter: { matchType: "EXACT", value: `/${slug}` } } },
      ],
    },
  };
  const host = platformStoreHost();
  const platformBranch = host
    ? {
        andGroup: {
          expressions: [
            { filter: { fieldName: "hostName", stringFilter: { matchType: "EXACT", value: host, caseSensitive: false } } },
            pathMatch,
          ],
        },
      }
    : pathMatch;

  if (!customDomain) return platformBranch;
  return {
    orGroup: {
      expressions: [
        { filter: { fieldName: "hostName", stringFilter: { matchType: "EXACT", value: customDomain, caseSensitive: false } } },
        platformBranch,
      ],
    },
  };
}

/** Normalizes a GA4 pagePath for display (strips `/<slug>` prefix and trailing slash; ignores `/preview/...`). */
function normalizeStorePath(raw: string | undefined, slug: string): string | null {
  if (!raw) return null;
  let p = raw.split("?")[0].trim();
  if (!p.startsWith("/")) p = `/${p}`;
  const prefix = `/${slug}`;
  if (p === prefix) p = "/";
  else if (p.startsWith(`${prefix}/`)) p = p.slice(prefix.length);
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  if (p.startsWith("/preview/") || p === "/preview") return null;
  return p || "/";
}

const num = (row: GaRow, idx: number) => {
  const v = Number(row.metricValues?.[idx]?.value ?? 0);
  return Number.isFinite(v) ? v : 0;
};
const dim = (row: GaRow, idx: number) => {
  const v = row.dimensionValues?.[idx]?.value?.trim();
  if (!v || v === "(not set)") return "Other";
  if (v === "(direct)") return "Direct";
  return v;
};

async function fetchGa4VisitorData(cfg: Ga4Config, slug: string, customDomain: string | null): Promise<VisitorData> {
  const token = await getAccessToken(cfg);
  const dateRanges = [{ startDate: `${DAYS}daysAgo`, endDate: "today" }];
  const dimensionFilter = storeFilter(slug, customDomain);

  const [sourceRows, deviceRows, countryRows, pageRows] = await Promise.all([
    runReport(cfg, token, {
      dateRanges,
      dimensionFilter,
      dimensions: [{ name: "sessionSource" }],
      metrics: [{ name: "sessions" }, { name: "screenPageViewsPerSession" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: MANY,
    }),
    runReport(cfg, token, {
      dateRanges,
      dimensionFilter,
      dimensions: [{ name: "deviceCategory" }, { name: "browser" }, { name: "operatingSystem" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: MANY,
    }),
    runReport(cfg, token, {
      dateRanges,
      dimensionFilter,
      dimensions: [{ name: "country" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: MANY,
    }),
    runReport(cfg, token, {
      dateRanges,
      dimensionFilter,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: MANY,
    }),
  ]);

  const parsedSources = sourceRows
    .map((r) => ({ name: dim(r, 0), sessions: num(r, 0), pps: num(r, 1) }))
    .filter((r) => r.sessions > 0);
  const sessions = parsedSources.reduce((a, r) => a + r.sessions, 0);
  const pagesPerSession = sessions
    ? parsedSources.reduce((a, r) => a + r.pps * r.sessions, 0) / sessions
    : 0;

  const sources: Breakdown = parsedSources.slice(0, TOP).map(({ name, sessions: s }) => ({ name, sessions: s }));
  const devices: DeviceRow[] = deviceRows
    .map((r) => ({ device: dim(r, 0), browser: dim(r, 1), os: dim(r, 2), sessions: num(r, 0) }))
    .filter((r) => r.sessions > 0)
    .slice(0, MANY);
  const countries: Breakdown = countryRows
    .map((r) => ({ name: dim(r, 0), sessions: num(r, 0) }))
    .filter((r) => r.sessions > 0)
    .slice(0, MANY);

  // Merge equivalent paths (e.g. `/pcorp/about` and `/about` both become `/about`).
  const pageTotals = new Map<string, number>();
  for (const r of pageRows) {
    const p = normalizeStorePath(r.dimensionValues?.[0]?.value, slug);
    const views = num(r, 0);
    if (!p || views <= 0) continue;
    pageTotals.set(p, (pageTotals.get(p) ?? 0) + views);
  }
  const pages: Breakdown = Array.from(pageTotals, ([name, views]) => ({ name, sessions: views }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 10);

  return { days: DAYS, sessions, botSessions: 0, pagesPerSession, sources, pages, devices, countries };
}

// ---- cache (same Store.settings row-lock pattern as clarity-insights.ts)

type Saved = { fetchedAt: string | null; nextTryAt: string; error: string | null; data: VisitorData | null };
const isoIn = (ms: number) => new Date(Date.now() + ms).toISOString();

function parseSaved(raw: unknown): Saved | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.nextTryAt !== "string") return null;
  const data = r.data && typeof r.data === "object" ? (r.data as VisitorData) : null;
  // Drop older cached snapshots that predate `pages` so the next visit fetches the full shape.
  if (data && !Array.isArray(data.pages)) return null;
  return {
    fetchedAt: typeof r.fetchedAt === "string" ? r.fetchedAt : null,
    nextTryAt: r.nextTryAt,
    error: typeof r.error === "string" ? r.error : null,
    data,
  };
}

export async function fetchCachedGa4Insights(
  storeId: string,
): Promise<{ data: VisitorData | null; fetchedAt: string | null; error: string | null }> {
  const cfg = readGa4Config();
  if (!cfg) return { data: null, fetchedAt: null, error: "GA4 is not configured." };

  const store = await prismadb.store.findUnique({
    where: { id: storeId },
    select: { slug: true, customDomain: true, customDomainVerified: true, settings: true },
  });
  if (!store) return { data: null, fetchedAt: null, error: "Store not found." };

  const saved = parseSaved(settingsPart(store.settings, "ga4Insights"));
  if (saved && Date.parse(saved.nextTryAt) > Date.now()) {
    return { data: saved.data, fetchedAt: saved.fetchedAt, error: saved.error };
  }

  let claimed = false;
  const current = await updateSettingsPart<Saved>(storeId, "ga4Insights", (cur) => {
    const c = parseSaved(cur);
    if (c && Date.parse(c.nextTryAt) > Date.now()) return c;
    claimed = true;
    return { fetchedAt: c?.fetchedAt ?? null, error: c?.error ?? null, data: c?.data ?? null, nextTryAt: isoIn(CLAIM_MINUTES * 60 * 1000) };
  });
  if (!claimed) return { data: current?.data ?? null, fetchedAt: current?.fetchedAt ?? null, error: current?.error ?? null };

  let next: Saved;
  try {
    const domain = store.customDomainVerified && store.customDomain ? store.customDomain : null;
    const data = await fetchGa4VisitorData(cfg, store.slug, domain);
    next = { fetchedAt: new Date().toISOString(), nextTryAt: isoIn(GA4_REFRESH_HOURS * HOUR), error: null, data };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Could not reach Google Analytics.";
    console.error("[ga4-insights]", storeId, error);
    next = { fetchedAt: current?.fetchedAt ?? null, data: current?.data ?? null, nextTryAt: isoIn(RETRY_AFTER_FAILURE_MINUTES * 60 * 1000), error };
  }
  await updateSettingsPart(storeId, "ga4Insights", () => next);
  return { data: next.data, fetchedAt: next.fetchedAt, error: next.error };
}
