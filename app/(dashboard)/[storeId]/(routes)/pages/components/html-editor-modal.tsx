"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Loader } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { sectionSettingsSchemas } from "@/lib/home-layout";

const HtmlCodeMirror = dynamic(() => import("./html-code-mirror"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <Loader className="h-5 w-5 animate-spin text-foreground" />
    </div>
  ),
});

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
  "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "stop", "use",
]);

/** Validates custom-block HTML: schema rules, tag balance, and inline <script> JS syntax (parse-only). */
export function validateCustomHtml(raw: string): string[] {
  const errors: string[] = [];

  const schema = sectionSettingsSchemas.custom.shape.html.safeParse(raw);
  if (!schema.success) {
    for (const issue of schema.error.issues) errors.push(issue.message);
    if (!raw.trim()) return errors;
  }

  // Strip HTML comments before scanning tags/scripts.
  const withoutComments = raw.replace(/<!--[\s\S]*?-->/g, "");

  // Check unclosed <script> or <style> and parse-check inline <script> JS syntax.
  const openScriptCount = (withoutComments.match(/<script\b[^>]*>/gi) ?? []).length;
  const closeScriptCount = (withoutComments.match(/<\/script\s*>/gi) ?? []).length;
  if (openScriptCount !== closeScriptCount) {
    errors.push("Unclosed <script> tag.");
  } else {
    const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    let sm: RegExpExecArray | null;
    let scriptIdx = 0;
    while ((sm = scriptRe.exec(withoutComments)) !== null) {
      scriptIdx++;
      const attrs = sm[1] ?? "";
      const body = sm[2] ?? "";
      if (/\bsrc\s*=/.test(attrs) || !body.trim()) continue;
      if (/\btype\s*=\s*["']application\/(ld\+)?json["']/i.test(attrs)) continue;
      try {
        // Parse-only syntax check (never invokes the function).
        new Function(body);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Syntax error";
        errors.push(`Script #${scriptIdx}: ${msg}`);
      }
    }
  }

  const openStyleCount = (withoutComments.match(/<style\b[^>]*>/gi) ?? []).length;
  const closeStyleCount = (withoutComments.match(/<\/style\s*>/gi) ?? []).length;
  if (openStyleCount !== closeStyleCount) {
    errors.push("Unclosed <style> tag.");
  }

  // Check HTML tag balance outside <script> and <style>.
  const markup = withoutComments
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "");

  const stack: string[] = [];
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*(\/?)>/g;
  let tm: RegExpExecArray | null;
  while ((tm = tagRe.exec(markup)) !== null) {
    const full = tm[0];
    const tag = tm[1].toLowerCase();
    const selfClosing = tm[2] === "/" || VOID_TAGS.has(tag);
    if (full.startsWith("</")) {
      if (VOID_TAGS.has(tag)) continue;
      const top = stack[stack.length - 1];
      if (!top) {
        errors.push(`Unexpected closing tag </${tag}>.`);
        break;
      }
      if (top !== tag) {
        errors.push(`Mismatched closing tag </${tag}> (expected </${top}>).`);
        break;
      }
      stack.pop();
    } else if (!selfClosing) {
      stack.push(tag);
    }
  }
  if (stack.length > 0 && errors.length === 0) {
    errors.push(`Unclosed <${stack[stack.length - 1]}> tag.`);
  }

  return errors;
}

interface HtmlEditorModalProps {
  open: boolean;
  initialValue: string;
  onClose: () => void;
  onSave: (nextHtml: string) => void;
}

export function HtmlEditorModal({ open, initialValue, onClose, onSave }: HtmlEditorModalProps) {
  if (!open) return null;
  return <HtmlEditorModalContent initialValue={initialValue} onClose={onClose} onSave={onSave} />;
}

function HtmlEditorModalContent({ initialValue, onClose, onSave }: Omit<HtmlEditorModalProps, "open">) {
  const [draft, setDraft] = useState(initialValue);
  const errors = useMemo(() => validateCustomHtml(draft), [draft]);
  const hasErrors = errors.length > 0;
  const isDirty = draft !== initialValue;

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex h-[90dvh] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-5 py-3.5 pr-12">
          <DialogTitle className="text-base font-semibold">HTML</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            HTML, &lt;style&gt;, and &lt;script&gt;. No vh units.
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden bg-background">
          <HtmlCodeMirror value={draft} onChange={setDraft} />
        </div>

        {hasErrors && (
          <div className="shrink-0 space-y-1 border-t bg-destructive/10 px-5 py-2.5 text-xs text-destructive">
            {errors.slice(0, 3).map((err, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-background px-5 py-3">
          <span className="text-xs text-muted-foreground">
            {hasErrors ? `${errors.length} ${errors.length === 1 ? "error" : "errors"}` : `${draft.length.toLocaleString()} chars · Valid`}
          </span>
          <div className="flex gap-2">
            {isDirty ? (
              <>
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={hasErrors}
                  onClick={() => {
                    onSave(draft);
                    onClose();
                  }}
                >
                  Save HTML
                </Button>
              </>
            ) : (
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
