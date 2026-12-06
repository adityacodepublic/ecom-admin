"use client";

import { useMemo, useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Plus, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CUSTOM_FIELDS_MAX,
  sectionSettingsSchemas,
  type CustomField,
  type CustomLeafField,
} from "@/lib/home-layout";

type LeafType = CustomLeafField["type"];
type AnyFieldType = CustomField["type"];

const LEAF_TYPES: { value: LeafType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "textarea", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Toggle (boolean)" },
  { value: "url", label: "URL / Link" },
  { value: "color", label: "Color" },
  { value: "select", label: "Dropdown (select)" },
  { value: "image", label: "Single media (image/video)" },
  { value: "images", label: "Media gallery (images/videos)" },
];

const ALL_TYPES: { value: AnyFieldType; label: string }[] = [
  ...LEAF_TYPES,
  { value: "list", label: "Repeatable list" },
];

type DraftField = {
  id: number;
  key: string;
  label: string;
  type: AnyFieldType;
  description: string;
  optionsText: string;
  itemFields: DraftField[];
};

function toDraft(field: CustomField | CustomLeafField, idGen: () => number): DraftField {
  return {
    id: idGen(),
    key: field.key,
    label: field.label,
    type: field.type,
    description: field.description ?? "",
    optionsText: field.type === "select" ? field.options.join(", ") : "",
    itemFields: field.type === "list" ? field.itemFields.map((sub) => toDraft(sub, idGen)) : [],
  };
}

function fromDraftLeaf(d: DraftField): CustomLeafField {
  const base = {
    key: d.key.trim(),
    label: d.label.trim(),
    ...(d.description.trim() ? { description: d.description.trim() } : {}),
  };
  if (d.type === "select") {
    const options = d.optionsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return { ...base, type: "select", options };
  }
  return { ...base, type: (d.type === "list" ? "text" : d.type) as Exclude<LeafType, "select"> };
}

function fromDraft(d: DraftField): CustomField {
  if (d.type === "list") {
    return {
      key: d.key.trim(),
      label: d.label.trim(),
      ...(d.description.trim() ? { description: d.description.trim() } : {}),
      type: "list",
      itemFields: d.itemFields.map(fromDraftLeaf),
    };
  }
  return fromDraftLeaf(d);
}

function makeEmptyDraft(id: number, existingKeys: string[], allowList: boolean): DraftField {
  const used = new Set(existingKeys);
  let n = 1;
  while (used.has(`field${n}`)) n++;
  return {
    id,
    key: `field${n}`,
    label: `Field ${n}`,
    type: allowList ? "text" : "text",
    description: "",
    optionsText: "",
    itemFields: [],
  };
}

function FieldRow({
  draft,
  index,
  total,
  allowList,
  onChange,
  onMove,
  onRemove,
  nextId,
}: {
  draft: DraftField;
  index: number;
  total: number;
  allowList: boolean;
  onChange: (next: DraftField) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  nextId: () => number;
}) {
  const types = allowList ? ALL_TYPES : LEAF_TYPES;

  const setType = (type: AnyFieldType) => {
    const patch: Partial<DraftField> = { type };
    if (type === "select" && !draft.optionsText.trim()) patch.optionsText = "Option 1, Option 2";
    if (type === "list" && draft.itemFields.length === 0) {
      patch.itemFields = [
        { id: nextId(), key: "title", label: "Title", type: "text", description: "", optionsText: "", itemFields: [] },
        { id: nextId(), key: "body", label: "Description", type: "textarea", description: "", optionsText: "", itemFields: [] },
      ];
    }
    onChange({ ...draft, ...patch });
  };

  return (
    <div className="space-y-3 rounded-lg border bg-background p-3">
      <div className="flex items-center justify-between gap-2 border-b pb-2">
        <span className="text-xs font-medium text-muted-foreground">
          {allowList ? `Field ${index + 1}` : `Item field ${index + 1}`} · <code>{draft.key || "…"}</code>
        </span>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={index === total - 1} onClick={() => onMove(1)} aria-label="Move down">
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={onRemove} aria-label="Remove field">
            <Trash className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-xs">Key</Label>
          <Input placeholder="e.g. heroTitle" value={draft.key} onChange={(e) => onChange({ ...draft, key: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Label</Label>
          <Input placeholder="e.g. Hero headline" value={draft.label} onChange={(e) => onChange({ ...draft, label: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={draft.type} onValueChange={(v) => setType(v as AnyFieldType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {types.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Help text (optional)</Label>
        <Input
          placeholder="Short hint shown below the input"
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.target.value })}
        />
      </div>

      {draft.type === "select" && (
        <div className="space-y-1">
          <Label className="text-xs">Options (comma-separated)</Label>
          <Input
            placeholder="Small, Medium, Large"
            value={draft.optionsText}
            onChange={(e) => onChange({ ...draft, optionsText: e.target.value })}
          />
        </div>
      )}

      {allowList && draft.type === "list" && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3">
          <Label className="text-xs">Fields inside each list item</Label>
          {draft.itemFields.map((sub, si) => (
            <FieldRow
              key={sub.id}
              draft={sub}
              index={si}
              total={draft.itemFields.length}
              allowList={false}
              nextId={nextId}
              onChange={(nextSub) =>
                onChange({ ...draft, itemFields: draft.itemFields.map((x, i) => (i === si ? nextSub : x)) })
              }
              onMove={(delta) => {
                const target = si + delta;
                if (target < 0 || target >= draft.itemFields.length) return;
                const copy = [...draft.itemFields];
                [copy[si], copy[target]] = [copy[target], copy[si]];
                onChange({ ...draft, itemFields: copy });
              }}
              onRemove={() =>
                onChange({ ...draft, itemFields: draft.itemFields.filter((_, i) => i !== si) })
              }
            />
          ))}
          {draft.itemFields.length < 12 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onChange({
                  ...draft,
                  itemFields: [...draft.itemFields, makeEmptyDraft(nextId(), draft.itemFields.map((x) => x.key), false)],
                })
              }
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add item field
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

interface FieldsSchemaModalProps {
  open: boolean;
  initialFields: CustomField[];
  onClose: () => void;
  onSave: (nextFields: CustomField[]) => void;
}

export function FieldsSchemaModal({ open, initialFields, onClose, onSave }: FieldsSchemaModalProps) {
  if (!open) return null;
  return <FieldsSchemaModalContent initialFields={initialFields} onClose={onClose} onSave={onSave} />;
}

function FieldsSchemaModalContent({ initialFields, onClose, onSave }: Omit<FieldsSchemaModalProps, "open">) {
  const [idCounter] = useState(() => ({ current: 1 }));
  const nextId = () => idCounter.current++;
  const [rows, setRows] = useState<DraftField[]>(() => initialFields.map((f) => toDraft(f, nextId)));

  const initialSnapshot = useMemo(() => JSON.stringify(initialFields), [initialFields]);
  const candidate = useMemo(() => rows.map(fromDraft), [rows]);
  const isDirty = useMemo(() => JSON.stringify(candidate) !== initialSnapshot, [candidate, initialSnapshot]);
  const validation = useMemo(() => sectionSettingsSchemas.custom.shape.fields.safeParse(candidate), [candidate]);

  const errorMessage = validation.success
    ? null
    : validation.error.issues[0]
      ? `${validation.error.issues[0].path.length ? `Field ${Number(validation.error.issues[0].path[0]) + 1}: ` : ""}${validation.error.issues[0].message}`
      : "Invalid fields schema";

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex h-[88dvh] w-[calc(100vw-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-5 py-3.5 pr-12">
          <DialogTitle className="text-base font-semibold">Editable fields</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Inputs shown in the Content form (<code>STORE_DATA.props.&lt;key&gt;</code>).
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-muted/20 p-5">
          {rows.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No fields yet.</p>
          )}
          {rows.map((row, idx) => (
            <FieldRow
              key={row.id}
              draft={row}
              index={idx}
              total={rows.length}
              allowList
              nextId={nextId}
              onChange={(next) => setRows((cur) => cur.map((r, i) => (i === idx ? next : r)))}
              onMove={(delta) => {
                setRows((cur) => {
                  const target = idx + delta;
                  if (target < 0 || target >= cur.length) return cur;
                  const copy = [...cur];
                  [copy[idx], copy[target]] = [copy[target], copy[idx]];
                  return copy;
                });
              }}
              onRemove={() => setRows((cur) => cur.filter((_, i) => i !== idx))}
            />
          ))}
          {rows.length < CUSTOM_FIELDS_MAX && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRows((cur) => [...cur, makeEmptyDraft(nextId(), cur.map((r) => r.key), true)])}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Add field
            </Button>
          )}
        </div>

        {errorMessage && (
          <div className="flex shrink-0 items-center gap-1.5 border-t bg-destructive/10 px-5 py-2.5 text-xs text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-background px-5 py-3">
          <span className="text-xs text-muted-foreground">
            {rows.length} / {CUSTOM_FIELDS_MAX} fields
          </span>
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
                  Save fields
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
