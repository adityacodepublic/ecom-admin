"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ImagePlus, Play, Plus, Trash, X } from "lucide-react";

import { MediaPicker } from "@/components/media/media-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CUSTOM_LIST_ITEMS_MAX, type CustomField, type CustomLeafField } from "@/lib/home-layout";
import { thumbUrl, type MediaItem } from "@/lib/media";
import { parseVideoUrl } from "@/lib/video";

function MediaTile({ url, size = "sm" }: { url: string; size?: "sm" | "md" }) {
  const video = parseVideoUrl(url);
  const dim = size === "md" ? "h-16 w-16" : "h-12 w-12";
  if (video) {
    return (
      <div className={`relative flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded border bg-zinc-900 text-white`}>
        {video.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        )}
        <span className="pointer-events-none absolute flex h-5 w-5 items-center justify-center rounded-full bg-black/70">
          <Play className="ml-0.5 h-3 w-3 fill-current" />
        </span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={thumbUrl(url, 128)} alt="" className={`${dim} shrink-0 rounded border object-cover`} />
  );
}

function SingleMediaInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-input p-2">
      {value ? (
        <MediaTile url={value} size="md" />
      ) : (
        <span className="px-1 text-sm text-muted-foreground">No media selected.</span>
      )}
      <div className="ml-auto flex items-center gap-1.5">
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <ImagePlus className="mr-1.5 h-4 w-4" />
          {value ? "Change" : "Choose"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="icon" aria-label="Clear media" onClick={() => onChange("")}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        multiple={false}
        allowVideo
        onSelect={(items: MediaItem[]) => {
          if (items[0]?.url) onChange(items[0].url);
        }}
      />
    </div>
  );
}

function MultiMediaInput({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [open, setOpen] = useState(false);

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const onPick = (items: MediaItem[]) => {
    const have = new Set(value);
    const added = items.map((i) => i.url).filter((u) => !have.has(u));
    if (added.length) onChange([...value, ...added]);
  };

  return (
    <div className="space-y-2 rounded-md border border-input p-2.5">
      {value.length === 0 ? (
        <p className="text-sm text-muted-foreground">No media added yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {value.map((url, idx) => (
            <div key={url} className="flex flex-col items-center gap-1 rounded border p-1">
              <MediaTile url={url} size="md" />
              <div className="flex items-center gap-0.5">
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move left">
                  <ArrowLeft className="h-3 w-3" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" disabled={idx === value.length - 1} onClick={() => move(idx, 1)} aria-label="Move right">
                  <ArrowRight className="h-3 w-3" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => onChange(value.filter((_, i) => i !== idx))} aria-label="Remove">
                  <Trash className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <ImagePlus className="mr-1.5 h-4 w-4" />
        Add media
      </Button>
      <MediaPicker open={open} onOpenChange={setOpen} multiple allowVideo existingUrls={value} onSelect={onPick} />
    </div>
  );
}

const textareaClass =
  "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function LeafFieldControl({
  field,
  value,
  onChange,
  idPrefix,
}: {
  field: CustomLeafField;
  value: unknown;
  onChange: (next: unknown) => void;
  idPrefix: string;
}) {
  const inputId = `${idPrefix}-${field.key}`;

  if (field.type === "boolean") {
    return (
      <div className="space-y-1">
        <label htmlFor={inputId} className="flex items-center gap-2 text-sm font-medium">
          <Checkbox id={inputId} checked={value === true} onCheckedChange={(v) => onChange(v === true)} />
          {field.label}
        </label>
        {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={inputId}>{field.label}</Label>
      {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}

      {field.type === "text" && (
        <Input id={inputId} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />
      )}

      {field.type === "textarea" && (
        <textarea id={inputId} rows={3} className={textareaClass} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />
      )}

      {field.type === "url" && (
        <Input id={inputId} type="url" placeholder="https://... or /category/..." value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />
      )}

      {field.type === "number" && (
        <Input
          id={inputId}
          type="number"
          className="max-w-[12rem]"
          value={typeof value === "number" && Number.isFinite(value) ? String(value) : ""}
          onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        />
      )}

      {field.type === "color" && (
        <div className="flex max-w-xs items-center gap-2">
          <input
            type="color"
            aria-label={field.label}
            className="h-9 w-11 cursor-pointer rounded border border-input bg-transparent p-0.5"
            value={typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : "#111827"}
            onChange={(e) => onChange(e.target.value)}
          />
          <Input id={inputId} value={typeof value === "string" ? value : ""} placeholder="#111827" onChange={(e) => onChange(e.target.value)} />
        </div>
      )}

      {field.type === "select" && (
        <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
          <SelectTrigger id={inputId}>
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {field.type === "image" && <SingleMediaInput value={typeof value === "string" ? value : ""} onChange={onChange} />}

      {field.type === "images" && (
        <MultiMediaInput
          value={Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function emptyItem(itemFields: CustomLeafField[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of itemFields) {
    if (f.type === "boolean") out[f.key] = false;
    else if (f.type === "images") out[f.key] = [];
    else if (f.type === "select") out[f.key] = f.options[0] ?? "";
    else if (f.type !== "number") out[f.key] = "";
  }
  return out;
}

function ListFieldControl({
  field,
  value,
  onChange,
}: {
  field: Extract<CustomField, { type: "list" }>;
  value: unknown;
  onChange: (next: Record<string, unknown>[]) => void;
}) {
  const items: Record<string, unknown>[] = Array.isArray(value)
    ? value.map((v) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}))
    : [];

  const updateItem = (idx: number, key: string, nextVal: unknown) => {
    onChange(items.map((item, i) => (i === idx ? { ...item, [key]: nextVal } : item)));
  };

  const move = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange(next);
  };

  return (
    <div className="space-y-2.5">
      <div>
        <Label>{field.label}</Label>
        {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
      </div>

      {items.length === 0 && <p className="text-sm text-muted-foreground">No items yet.</p>}

      {items.map((item, idx) => (
        <div key={idx} className="space-y-3 rounded-md border p-3">
          <div className="flex items-center justify-between gap-2 border-b pb-2">
            <span className="text-xs font-medium text-muted-foreground">Item {idx + 1}</span>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move up">
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Move down">
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onChange(items.filter((_, i) => i !== idx))} aria-label="Remove item">
                <Trash className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          {field.itemFields.map((sub) => (
            <LeafFieldControl
              key={sub.key}
              field={sub}
              value={item[sub.key]}
              onChange={(v) => updateItem(idx, sub.key, v)}
              idPrefix={`prop-${field.key}-${idx}`}
            />
          ))}
        </div>
      ))}

      {items.length < CUSTOM_LIST_ITEMS_MAX && (
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, emptyItem(field.itemFields)])}>
          <Plus className="mr-1.5 h-4 w-4" /> Add {field.label}
        </Button>
      )}
    </div>
  );
}

/** Friendly form rendered from a custom component's `fields` schema, writing into `settings.props`. */
export function CustomPropsEditor({
  fields,
  value,
  onChange,
}: {
  fields: CustomField[];
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  if (fields.length === 0) return null;

  const setKey = (key: string, nextVal: unknown) => onChange({ ...value, [key]: nextVal });

  return (
    <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
      {fields.map((field) =>
        field.type === "list" ? (
          <ListFieldControl key={field.key} field={field} value={value[field.key]} onChange={(v) => setKey(field.key, v)} />
        ) : (
          <LeafFieldControl key={field.key} field={field} value={value[field.key]} onChange={(v) => setKey(field.key, v)} idPrefix="prop" />
        ),
      )}
    </div>
  );
}
