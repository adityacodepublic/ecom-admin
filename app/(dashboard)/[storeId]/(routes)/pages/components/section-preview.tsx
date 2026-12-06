"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader } from "lucide-react";

import type { PageKind, PageSection } from "@/lib/home-layout";

const emptySubscribe = () => () => {};
const getViewportHeight = () => window.innerHeight;

/**
 * The real store component for one section, rendered by the store's /preview/section?live=1
 * route in an iframe. Block JSON is sent via postMessage (no URL length limit, no iframe reload
 * or white flash on edits), and the frame fits the height the store page reports.
 */
export const SectionPreview = ({
  storeUrl,
  page,
  itemId,
  section,
}: {
  storeUrl: string;
  page: PageKind;
  itemId?: string;
  section: PageSection;
}) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iframeReadyRef = useRef(false);
  const hasRenderedRef = useRef(false);

  const [height, setHeight] = useState(180);
  const [ready, setReady] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const viewportHeight = useSyncExternalStore(emptySubscribe, getViewportHeight, () => null);
  const storeOrigin = new URL(storeUrl).origin;

  // Tiny constant URL (never embeds section JSON -> avoids 414 URI_TOO_LONG).
  const src = viewportHeight
    ? `${storeUrl}/preview/section?live=1&vh=${viewportHeight}&page=${page}${itemId ? `&${page === "product" ? "productId" : "categoryId"}=${encodeURIComponent(itemId)}` : ""}`
    : undefined;

  const latestPayloadRef = useRef({ page, itemId, section });
  latestPayloadRef.current = { page, itemId, section };

  const postSection = useCallback(() => {
    const win = frame.current?.contentWindow;
    if (!win || !iframeReadyRef.current) return;
    const { page: p, itemId: id, section: sec } = latestPayloadRef.current;
    if (hasRenderedRef.current) setUpdating(true);
    win.postMessage(
      {
        type: "section-preview-render",
        page: p,
        section: sec,
        productId: p === "product" ? id : undefined,
        categoryId: p === "category" ? id : undefined,
      },
      storeOrigin,
    );
  }, [storeOrigin]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== storeOrigin || e.source !== frame.current?.contentWindow) return;
      const d = e.data;
      if (d?.type === "section-preview-ready") {
        iframeReadyRef.current = true;
        postSection();
      } else if (d?.type === "section-preview-rendered") {
        hasRenderedRef.current = true;
        setUpdating(false);
        setReady(true);
      } else if (d?.type === "section-preview-height" && typeof d.height === "number" && d.height >= 20) {
        setHeight(d.height);
        if (hasRenderedRef.current) setReady(true);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [storeOrigin, postSection]);

  // Reset ready state only if the iframe URL itself changes (e.g. switching previewed product/category).
  useEffect(() => {
    iframeReadyRef.current = false;
    hasRenderedRef.current = false;
    setReady(false);
    setUpdating(false);
  }, [src]);

  // Push subsequent edits cleanly (debounced 250ms; first render fires immediately on section-preview-ready).
  useEffect(() => {
    if (!iframeReadyRef.current) return;
    const timer = setTimeout(postSection, 250);
    return () => clearTimeout(timer);
  }, [section, page, itemId, postSection]);

  useEffect(() => {
    return () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    };
  }, []);

  const flashHint = () => {
    setShowHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setShowHint(false), 2200);
  };

  return (
    <div
      className="relative overflow-hidden rounded-md border bg-white select-none"
      onPointerDown={flashHint}
      onDragStart={(e) => e.preventDefault()}
    >
      {!ready && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white">
          <Loader className="h-5 w-5 animate-spin text-foreground" aria-label="Loading preview" />
        </div>
      )}

      {ready && updating && (
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5 rounded-full border bg-background/90 px-2 py-1 text-[11px] font-medium text-foreground shadow-sm backdrop-blur-sm">
          <Loader className="h-3.5 w-3.5 animate-spin" />
        </div>
      )}

      <iframe
        ref={frame}
        src={src}
        title="Section preview"
        scrolling="no"
        // A preview only: links inside must not navigate the frame, and it never takes focus.
        tabIndex={-1}
        className={`pointer-events-none block w-full overflow-hidden border-0 bg-white transition-opacity duration-150 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
        style={{ height }}
      />

      <span
        aria-live="polite"
        className={`pointer-events-none absolute right-2.5 top-2.5 rounded-full border bg-background/90 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur-sm transition-opacity duration-200 ${
          showHint ? "opacity-100" : "opacity-0"
        }`}
      >
        Preview only
      </span>
    </div>
  );
};
