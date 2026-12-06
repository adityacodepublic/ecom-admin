"use client";

import { useState, type ReactNode } from "react";
import { Monitor, Smartphone, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface SectionEditStudioProps {
  title: string;
  description: string;
  onClose: () => void;
  /** Live preview pane (omitted for Markdown blocks whose editor is already WYSIWYG). */
  preview?: ReactNode;
  children: ReactNode;
}

/**
 * Full-screen split-pane block editor: sticky top bar (title, description, viewport switch, X close),
 * independently scrollable form on the left and live storefront preview on the right (tabs on mobile).
 */
export function SectionEditStudio({ title, description, onClose, preview, children }: SectionEditStudioProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const hasPreview = Boolean(preview);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 [&>button]:hidden">
        {/* Sticky top header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b bg-background px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <DialogTitle className="truncate text-base font-semibold sm:text-lg">{title}</DialogTitle>
            <DialogDescription className="truncate text-xs text-muted-foreground sm:text-sm">
              {description}
            </DialogDescription>
          </div>

          {hasPreview && (
            <div className="hidden items-center rounded-lg border bg-muted/40 p-0.5 lg:flex" role="group" aria-label="Preview viewport">
              <Button
                type="button"
                size="sm"
                variant={viewport === "desktop" ? "secondary" : "ghost"}
                className="h-7 gap-1.5 px-2.5 text-xs"
                onClick={() => setViewport("desktop")}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === "mobile" ? "secondary" : "ghost"}
                className="h-7 gap-1.5 px-2.5 text-xs"
                onClick={() => setViewport("mobile")}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </Button>
            </div>
          )}

          <Button type="button" variant="ghost" size="icon" aria-label="Close editor" onClick={onClose} className="shrink-0">
            <X className="h-5 w-5" />
          </Button>
        </header>

        {/* Mobile Edit / Preview toggle */}
        {hasPreview && (
          <div className="grid shrink-0 grid-cols-2 border-b bg-muted/30 p-1 lg:hidden">
            <Button
              type="button"
              size="sm"
              variant={mobileTab === "edit" ? "secondary" : "ghost"}
              className="h-8 text-xs font-medium"
              onClick={() => setMobileTab("edit")}
            >
              Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mobileTab === "preview" ? "secondary" : "ghost"}
              className="h-8 text-xs font-medium"
              onClick={() => setMobileTab("preview")}
            >
              Preview
            </Button>
          </div>
        )}

        {/* Split workspace: preview on left, form on right */}
        {hasPreview ? (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div
              className={`min-h-0 min-w-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6 lg:block ${
                mobileTab === "preview" ? "block" : "hidden"
              }`}
            >
              <div
                className={
                  viewport === "mobile"
                    ? "mx-auto w-[390px] max-w-full overflow-hidden rounded-2xl shadow-md"
                    : "mx-auto w-full max-w-[1440px]"
                }
              >
                {preview}
              </div>
            </div>
            <div
              className={`min-h-0 w-full shrink-0 overflow-y-auto border-l bg-background p-4 sm:p-5 lg:block lg:w-[440px] xl:w-[480px] ${
                mobileTab === "edit" ? "block" : "hidden"
              }`}
            >
              {children}
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:p-6">
            <div className="mx-auto max-w-4xl">{children}</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
