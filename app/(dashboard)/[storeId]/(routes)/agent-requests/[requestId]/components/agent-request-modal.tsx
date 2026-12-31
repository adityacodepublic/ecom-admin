"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Code2, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { parseQuery, summarize } from "./describe";
import { JsonTree } from "./json-tree";
import type { Lookups } from "./lookups";

type RequestStatus = "pending" | "approved" | "denied" | "failed";

type AgentRequest = {
  id: string;
  method: string;
  path: string;
  query?: unknown;
  body?: unknown;
  status: RequestStatus;
  createdAt: string;
  decidedAt?: string;
  result?: { status: number; body: unknown };
};

type Load =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "error" }
  | { state: "ready"; request: AgentRequest };

const hasBody = (b: unknown) =>
  b !== undefined && b !== null && !(typeof b === "object" && Object.keys(b as object).length === 0);

const formatTime = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

const actionPill = (method: string) => {
  const m = method.toUpperCase();
  if (m === "DELETE") {
    return {
      label: "Delete",
      className: "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/10",
    };
  }
  if (m === "POST") {
    return {
      label: "New",
      className:
        "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300",
    };
  }
  return {
    label: "Update",
    className: "border-border bg-secondary text-secondary-foreground hover:bg-secondary",
  };
};

const STATUS_META: Record<
  Exclude<RequestStatus, "pending">,
  {
    pill: string;
    pillClass: string;
    bannerClass: string;
    iconClass: string;
    title: string;
    description: string;
    Icon: typeof CheckCircle2;
  }
> = {
  approved: {
    pill: "Done",
    pillClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
    bannerClass:
      "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100",
    iconClass: "text-emerald-600 dark:text-emerald-400",
    title: "Already completed",
    description: "This request was approved and applied to your store. You can let the agent know.",
    Icon: CheckCircle2,
  },
  denied: {
    pill: "Cancelled",
    pillClass: "border-border bg-muted text-muted-foreground hover:bg-muted",
    bannerClass: "border-border bg-muted/50 text-foreground",
    iconClass: "text-muted-foreground",
    title: "Request cancelled",
    description: "This request was denied. Nothing was changed in your store.",
    Icon: XCircle,
  },
  failed: {
    pill: "Failed",
    pillClass: "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/10",
    bannerClass: "border-destructive/30 bg-destructive/5 text-foreground",
    iconClass: "text-destructive",
    title: "Could not complete change",
    description: "This request was approved, but the change could not be applied.",
    Icon: AlertCircle,
  },
};

export const AgentRequestModal = ({
  storeId,
  requestId,
  lookups,
}: {
  storeId: string;
  requestId: string;
  lookups: Lookups;
}) => {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const fetchRequest = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      const res = await fetch(`/api/${storeId}/agent-requests/${requestId}`);
      if (res.status === 404) return setLoad({ state: "missing" });
      if (!res.ok) return setLoad({ state: "error" });
      setLoad({ state: "ready", request: await res.json() });
    } catch {
      setLoad({ state: "error" });
    }
  }, [storeId, requestId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/${storeId}/agent-requests/${requestId}`);
        if (cancelled) return;
        if (res.status === 404) return setLoad({ state: "missing" });
        if (!res.ok) return setLoad({ state: "error" });
        setLoad({ state: "ready", request: await res.json() });
      } catch {
        if (!cancelled) setLoad({ state: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, requestId]);

  const close = () => router.push(`/${storeId}/settings`);

  const decide = async (decision: "allow" | "deny") => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/${storeId}/agent-requests/${requestId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 404) {
        setLoad({ state: "missing" });
      } else if (res.status === 409) {
        // Already decided elsewhere — reload to show its actual completed/cancelled banner.
        await fetchRequest();
      } else if (!res.ok) {
        const e = data?.error;
        setError((typeof e === "string" ? e : e?.message) || "Something went wrong. Try again.");
      } else if (load.state === "ready") {
        setLoad({
          state: "ready",
          request: {
            ...load.request,
            status: data?.status ?? (decision === "allow" ? "approved" : "denied"),
            decidedAt: data?.decidedAt ?? new Date().toISOString(),
            result: data?.result ?? load.request.result,
          },
        });
      }
    } catch {
      setError("Could not reach the server. Try again.");
    }
    setBusy(false);
  };

  let modalTitle = "Approval request";
  let modalDescription = "Loading request details...";
  let content: React.ReactNode;

  if (load.state === "loading") {
    content = (
      <div className="space-y-4 py-1">
        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex justify-end gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
    );
  } else if (load.state === "error") {
    modalTitle = "Could not load request";
    modalDescription = "Something went wrong while fetching this request.";
    content = (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="space-y-1 text-sm">
            <p className="font-medium">Unable to load request details</p>
            <p className="text-muted-foreground">Please check your connection and try again.</p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={close}>
            Close
          </Button>
          <Button type="button" onClick={fetchRequest}>
            Try again
          </Button>
        </div>
      </div>
    );
  } else if (load.state === "missing") {
    modalTitle = "Link no longer active";
    modalDescription = "This approval request is unavailable.";
    content = (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium">Expired or already handled</p>
              <Badge variant="outline" className="border-border bg-background text-muted-foreground">
                Expired
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Approval links stay active for 30 minutes. Ask the agent to send a new request if you still want to make this change.
            </p>
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="button" onClick={close}>
            Close
          </Button>
        </div>
      </div>
    );
  } else {
    const r = load.request;
    const s = summarize(r, lookups);
    const query = parseQuery(r.query);
    const showBody = hasBody(r.body);
    const decided = r.status !== "pending";
    const action = actionPill(r.method);
    const statusInfo = decided ? STATUS_META[r.status as Exclude<RequestStatus, "pending">] : null;
    const createdLabel = formatTime(r.createdAt);
    const decidedLabel = formatTime(r.decidedAt);

    if (decided && statusInfo) {
      modalTitle = r.status === "approved" ? "Request completed" : r.status === "denied" ? "Request cancelled" : "Request failed";
      modalDescription = "Action has already been taken on this request.";
    } else if (s.destructive) {
      modalTitle = "Confirm deletion";
      modalDescription = "An assistant is asking to delete something from your store.";
    } else {
      modalTitle = "Approve change";
      modalDescription = "Review what the assistant wants to change in your store.";
    }

    content = (
      <div className="space-y-4">
        {statusInfo && (
          <div className={cn("flex items-start gap-3 rounded-lg border p-3.5", statusInfo.bannerClass)}>
            <statusInfo.Icon className={cn("mt-0.5 h-5 w-5 shrink-0", statusInfo.iconClass)} />
            <div className="min-w-0 space-y-0.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{statusInfo.title}</p>
                <Badge variant="outline" className={statusInfo.pillClass}>
                  {statusInfo.pill}
                </Badge>
              </div>
              <p className="text-muted-foreground">{statusInfo.description}</p>
            </div>
          </div>
        )}

        <div
          className={cn(
            "space-y-3 rounded-lg border p-4",
            !decided && s.destructive ? "border-destructive/30 bg-destructive/5" : "bg-muted/20",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={action.className}>
              {action.label}
            </Badge>
            {!decided && (
              <Badge
                variant="outline"
                className="border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
              >
                Pending approval
              </Badge>
            )}
          </div>

          <p className={cn("text-base font-semibold leading-snug sm:text-lg", !decided && s.destructive && "text-destructive")}>
            {s.title}
          </p>

          {!decided && s.destructive && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/25 bg-background/80 px-3 py-2 text-xs text-destructive">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>This permanently deletes this {s.subject.toLowerCase()} and cannot be undone.</span>
            </div>
          )}

          {s.fields.length > 0 && (
            <dl className="divide-y rounded-md border bg-background text-sm">
              {s.fields.map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 text-xs font-medium text-muted-foreground sm:w-32 sm:text-sm sm:font-normal">
                    {label}
                  </dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <Accordion type="single" collapsible className="rounded-lg border px-3.5">
          <AccordionItem value="technical" className="border-b-0">
            <AccordionTrigger className="py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:no-underline">
              <span className="flex items-center gap-2">
                <Code2 className="h-3.5 w-3.5" />
                Technical details
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 pb-3.5 pt-1">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Endpoint</p>
                <p className="break-all rounded-md border bg-muted/40 px-2.5 py-1.5 font-mono text-xs">
                  {r.method} {r.path}
                </p>
              </div>

              {query.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Query parameters</p>
                  <dl className="rounded-md border bg-muted/40 p-2.5 font-mono text-xs">
                    {query.map(([k, v], i) => (
                      <div key={`${k}-${i}`} className="flex gap-2 py-0.5">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="break-all">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Request data</p>
                {showBody ? (
                  <JsonTree value={r.body} openDepth={1} />
                ) : (
                  <p className="text-xs text-muted-foreground">No request body was sent.</p>
                )}
              </div>

              {r.result && (
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Response (HTTP {r.result.status})
                  </p>
                  <JsonTree value={r.result.body} openDepth={1} />
                </div>
              )}

              {(createdLabel || decidedLabel) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-2 text-[11px] text-muted-foreground">
                  {createdLabel && <span>Requested: {createdLabel}</span>}
                  {decidedLabel && <span>Decided: {decidedLabel}</span>}
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {decided ? (
          <div className="flex justify-end pt-1">
            <Button type="button" onClick={close}>
              Close
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={busy} onClick={() => decide("deny")}>
              Deny
            </Button>
            <Button
              type="button"
              variant={s.destructive ? "destructive" : "default"}
              disabled={busy}
              onClick={() => decide("allow")}
            >
              {busy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Working...
                </>
              ) : s.destructive ? (
                "Allow delete"
              ) : (
                "Allow change"
              )}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <Modal
      title={modalTitle}
      description={modalDescription}
      isOpen
      onClose={close}
      className="max-h-[85dvh] overflow-y-auto overflow-x-hidden sm:max-w-lg"
    >
      {content}
    </Modal>
  );
};
