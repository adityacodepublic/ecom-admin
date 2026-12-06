"use client";

import { useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { sectionSettingsSchemas, type DataQuery, type PageKind } from "@/lib/home-layout";
import { DataQueriesEditor, type Option } from "./data-queries-field";

interface QueriesModalProps {
  open: boolean;
  initialQueries: Record<string, DataQuery>;
  categories: Option[];
  page: PageKind;
  onClose: () => void;
  onSave: (nextQueries: Record<string, DataQuery>) => void;
}

export function QueriesModal({ open, ...props }: QueriesModalProps) {
  if (!open) return null;
  return <QueriesModalContent {...props} />;
}

function QueriesModalContent({ initialQueries, categories, page, onClose, onSave }: Omit<QueriesModalProps, "open">) {
  const [draft, setDraft] = useState<Record<string, DataQuery>>(initialQueries);

  const initialSnapshot = useMemo(() => JSON.stringify(initialQueries), [initialQueries]);
  const isDirty = useMemo(() => JSON.stringify(draft) !== initialSnapshot, [draft, initialSnapshot]);
  const validation = useMemo(() => sectionSettingsSchemas.custom.shape.queries.safeParse(draft), [draft]);
  const errorMessage = validation.success ? null : (validation.error.issues[0]?.message ?? "Invalid queries");
  const count = Object.keys(draft).length;

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex h-[85dvh] w-[calc(100vw-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-5 py-3.5 pr-12">
          <DialogTitle className="text-base font-semibold">Queries</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Live store data (<code>STORE_DATA.queries.&lt;name&gt;</code>).
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-muted/20 p-5">
          <DataQueriesEditor value={draft} onChange={setDraft} categories={categories} page={page} />
        </div>

        {errorMessage && (
          <div className="flex shrink-0 items-center gap-1.5 border-t bg-destructive/10 px-5 py-2.5 text-xs text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-background px-5 py-3">
          <span className="text-xs text-muted-foreground">{count} / 10 queries</span>
          <div className="flex gap-2">
            {isDirty ? (
              <>
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={!validation.success}
                  onClick={() => {
                    if (validation.success) {
                      onSave(validation.data);
                      onClose();
                    }
                  }}
                >
                  Save queries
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
