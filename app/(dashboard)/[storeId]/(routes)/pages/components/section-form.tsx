"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useController, useFormContext } from "react-hook-form";
import { z } from "zod";
import { ZodProvider, fieldConfig } from "@autoform/zod";
import type { AutoFormFieldProps } from "@autoform/react";

import { AutoForm } from "@/components/ui/autoform";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BillboardImagesField } from "@/components/billboard-images-field";
import { BILLBOARD_MAX_WIDTH, CURRENT_CATEGORY, SLIDES_MAX, sectionSettingsSchemas, type PageKind, type SectionType } from "@/lib/home-layout";
import { CodeField, dataQueriesField, type Option } from "./data-queries-field";
import { MarkdownStoreStyle } from "./markdown-style";

export type { Option };


interface SectionFormProps {
  /** The page the section is on (a custom component's data options depend on it). */
  page: PageKind;
  type: SectionType;
  settings: Record<string, unknown>;
  categories: Option[];
  saving: boolean;
  /** Every change, so the preview can follow the form before it is saved. */
  onChange: (settings: Record<string, unknown>) => void;
  onSave: (settings: Record<string, unknown>) => void;
  onCancel: () => void;
}

const NONE = "__none";

/** A select over a fixed option list. `optional` adds a "None" choice that clears the value. */
const optionsField = (options: Option[], optional: boolean) => {
  const OptionsField = ({ id, error }: AutoFormFieldProps) => {
    const { field } = useController({ name: id });
    return (
      <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? undefined : v)}>
        <SelectTrigger id={id} className={error ? "border-destructive" : ""}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          {optional && <SelectItem value={NONE}>None</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };
  return OptionsField;
};

// The same visual Markdown editor as the product description (browser only).
const MarkdownEditor = dynamic(() => import("@/components/ui/markdown-editor"), {
  ssr: false,
  loading: () => <div className="h-40 rounded-md border bg-muted/30" />,
});

/** The text of a Markdown block, in the visual Markdown editor, styled like the store (the shared spec, see markdown-style.tsx). */
const MarkdownField = ({ id, error }: AutoFormFieldProps) => {
  const { field } = useController({ name: id });
  return (
    <div className={`markdown-store ${error ? "rounded-md ring-1 ring-destructive" : ""}`}>
      <MarkdownStoreStyle />
      <MarkdownEditor value={field.value ?? ""} onChange={field.onChange} />
    </div>
  );
};

/** The images of a Billboard block: a strip and a button that opens the billboard image editor. */
const ImagesField = ({ id, error }: AutoFormFieldProps) => {
  const { field } = useController({ name: id });
  return <BillboardImagesField value={field.value ?? []} onChange={field.onChange} invalid={!!error} />;
};

const splitRatio = (raw: unknown): [string, string] => {
  if (typeof raw !== "string") return ["", ""];
  const m = /^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/.exec(raw.trim());
  return m ? [m[1], m[2]] : ["", ""];
};

/** One [ W ] : [ H ] ratio input pair with "Width" / "Height" captions below each box. Blank = natural image shape. */
const RatioBoxes = ({
  idPrefix,
  title,
  value,
  onChange,
  error,
}: {
  idPrefix: string;
  title: string;
  value: unknown;
  onChange: (next: string | undefined) => void;
  error?: string;
}) => {
  const [initW, initH] = splitRatio(value);
  const [w, setW] = useState(initW);
  const [h, setH] = useState(initH);

  const update = (nextW: string, nextH: string) => {
    setW(nextW);
    setH(nextH);
    const tw = nextW.trim();
    const th = nextH.trim();
    if (!tw && !th) onChange(undefined);
    else onChange(`${tw}:${th}`);
  };

  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <div className="flex items-start gap-1.5">
        <div className="grid flex-1 gap-1">
          <Input
            id={`${idPrefix}-w`}
            type="number"
            step="any"
            min={0.1}
            placeholder="Auto"
            className={`h-9 text-center ${error ? "border-destructive" : ""}`}
            value={w}
            onChange={(e) => update(e.target.value, h)}
            aria-label={`${title} width`}
          />
          <span className="text-center text-[11px] text-muted-foreground">Width</span>
        </div>
        <span className="pt-2 text-sm font-semibold text-muted-foreground">:</span>
        <div className="grid flex-1 gap-1">
          <Input
            id={`${idPrefix}-h`}
            type="number"
            step="any"
            min={0.1}
            placeholder="Auto"
            className={`h-9 text-center ${error ? "border-destructive" : ""}`}
            value={h}
            onChange={(e) => update(w, e.target.value)}
            aria-label={`${title} height`}
          />
          <span className="text-center text-[11px] text-muted-foreground">Height</span>
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};

/** Side-by-side Desktop + Mobile [ W ] : [ H ] boxes (blank = natural shape). */
const RatioPairField = () => {
  const { field, fieldState } = useController({ name: "aspectRatio" });
  const current = (field.value && typeof field.value === "object" ? field.value : {}) as { desktop?: string; mobile?: string };
  const nestedError = fieldState.error as { desktop?: { message?: string }; mobile?: { message?: string } } | undefined;

  const setSide = (key: "desktop" | "mobile", val: string | undefined) => {
    const next = { ...current, [key]: val };
    if (!next.desktop) delete next.desktop;
    if (!next.mobile) delete next.mobile;
    field.onChange(Object.keys(next).length > 0 ? next : undefined);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>Aspect ratio</Label>
        <p className="text-sm text-muted-foreground">Leave blank to use each image&apos;s natural shape.</p>
      </div>
      <div className="grid max-w-md grid-cols-2 gap-6">
        <RatioBoxes
          idPrefix="aspectRatio-desktop"
          title="Desktop"
          value={current.desktop}
          onChange={(v) => setSide("desktop", v)}
          error={nestedError?.desktop?.message}
        />
        <RatioBoxes
          idPrefix="aspectRatio-mobile"
          title="Mobile"
          value={current.mobile}
          onChange={(v) => setSide("mobile", v)}
          error={nestedError?.mobile?.message}
        />
      </div>
    </div>
  );
};

/** A whole number from an input box, or undefined when it is blank. */
const toCount = (raw: string) => (raw.trim() === "" ? undefined : Number(raw));

/** Desktop + Mobile "slides shown at once" boxes. A saved plain number (the older shape) fills both boxes. */
const SlidesPairField = () => {
  const { field, fieldState } = useController({ name: "slides" });
  const value = field.value;
  const current: { desktop?: number; mobile?: number } =
    typeof value === "number" || typeof value === "string"
      ? { desktop: Number(value), mobile: Number(value) }
      : value && typeof value === "object"
        ? value
        : {};
  const [desktop, setDesktop] = useState(current.desktop?.toString() ?? "");
  const [mobile, setMobile] = useState(current.mobile?.toString() ?? "");
  const nestedError = fieldState.error as { message?: string; desktop?: { message?: string }; mobile?: { message?: string } } | undefined;

  const update = (nextDesktop: string, nextMobile: string) => {
    setDesktop(nextDesktop);
    setMobile(nextMobile);
    field.onChange({ desktop: toCount(nextDesktop), mobile: toCount(nextMobile) });
  };

  const box = (id: string, title: string, val: string, onChange: (v: string) => void, error?: string) => (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <Input
        id={id}
        type="number"
        min={1}
        max={SLIDES_MAX}
        step={1}
        placeholder="1"
        className={`h-9 text-center ${error ? "border-destructive" : ""}`}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`Slides shown at once on ${title.toLowerCase()}`}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>Slides shown at once</Label>
        <p className="text-sm text-muted-foreground">1 to {SLIDES_MAX} on each device. Blank shows 1.</p>
      </div>
      <div className="grid max-w-md grid-cols-2 gap-6">
        {box("slides-desktop", "Desktop", desktop, (v) => update(v, mobile), nestedError?.desktop?.message)}
        {box("slides-mobile", "Mobile", mobile, (v) => update(desktop, v), nestedError?.mobile?.message)}
      </div>
      {nestedError?.message && <p className="text-xs text-destructive">{nestedError.message}</p>}
    </div>
  );
};

/** The billboard's max width in px. Blank = as wide as the column. */
const MaxWidthField = ({ id, error }: AutoFormFieldProps) => {
  const { field } = useController({ name: id });
  const [raw, setRaw] = useState(field.value == null ? "" : String(field.value));
  return (
    <div className="flex max-w-[12rem] items-center gap-2">
      <Input
        id={id}
        type="number"
        min={BILLBOARD_MAX_WIDTH.min}
        max={BILLBOARD_MAX_WIDTH.max}
        step={1}
        placeholder="None"
        className={`h-9 ${error ? "border-destructive" : ""}`}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          field.onChange(toCount(e.target.value));
        }}
      />
      <span className="text-sm text-muted-foreground">px</span>
    </div>
  );
};

/** The settings schema of a type, with the id fields shown as pickers. */
const formSchema = (type: SectionType) => {
  if (type === "custom") {
    // The HTML is a code box and the data is a row editor (data-queries-field.tsx).
    const custom = sectionSettingsSchemas.custom;
    return custom.extend({
      title: custom.shape.title.superRefine(fieldConfig({ label: "Name", description: "Only shown here in the admin." })),
      height: custom.shape.height.superRefine(
        fieldConfig({
          label: "Initial placeholder height (px)",
          description: "Used only while loading; the frame then auto-resizes up to 20,000 px.",
        }),
      ),
      html: custom.shape.html.superRefine(
        fieldConfig({ fieldType: "code", label: "HTML", description: "Inline <style> and <script>. Do not use vh units (the frame fits the content)." }),
      ),
      data: custom.shape.data.superRefine(fieldConfig({ fieldType: "dataQueries", label: "Data" })),
    });
  }
  const schema = sectionSettingsSchemas[type] as z.AnyZodObject;
  const fields = Object.fromEntries(
    Object.entries(schema.shape as Record<string, z.ZodTypeAny>).map(([key, field]) => {
      const { label, description } = FIELD_TEXT[key] ?? { label: field.description ?? key };
      return [key, field.superRefine(fieldConfig({ label, description, ...(FIELD_TYPE[key] && { fieldType: FIELD_TYPE[key] }) }))];
    }),
  );
  return schema.extend(fields);
};

/** Labels and help of the block settings (Billboard, Product list, Related products). */
const FIELD_TEXT: Record<string, { label: string; description?: string }> = {
  title: { label: "Title" },
  markdown: { label: "Text", description: "Headings, lists, links, images and tables. Shown on the store as formatted text." },
  images: { label: "Images", description: "In order. Each image can link to a store page or a website." },
  slides: { label: "Slides shown at once" },
  maxWidth: {
    label: "Max width",
    description: `Optional, ${BILLBOARD_MAX_WIDTH.min} to ${BILLBOARD_MAX_WIDTH.max} px. The billboard is never wider than this and sits centred, e.g. 880 for a video. Blank = the full column. Ignored with Full width.`,
  },
  aspectRatio: { label: "Aspect ratio" },
  fill: { label: "Fill image" },
  fullWidth: { label: "Full width" },
  rounded: { label: "Rounded corners" },
  autoplay: { label: "Play automatically" },
  categoryId: { label: "Category" },
  featuredOnly: { label: "Featured products only" },
  search: { label: "Search words", description: "Optional. Works like the store search box, e.g. “phone under 20000”." },
  limit: { label: "Number of products", description: "1 to 24." },
  grid: { label: "Grid style", description: "Big image tiles instead of product cards. The three settings below apply only to the grid style." },
  columns: { label: "Grid: columns", description: "2 or 3." },
  showName: { label: "Grid: show the product name" },
  showPrice: { label: "Grid: show the price" },
};
/** Fields shown with their own editor. */
const FIELD_TYPE: Record<string, string> = {
  images: "billboardImages",
  categoryId: "category",
  markdown: "markdown",
  aspectRatio: "ratioPair",
  slides: "slidesPair",
  maxWidth: "maxWidthPx",
};

/** Reports every form change to the parent. Lives inside AutoForm to reach its form context. */
const ChangeListener = ({ onChange }: { onChange: SectionFormProps["onChange"] }) => {
  const { watch } = useFormContext();
  useEffect(() => {
    const subscription = watch((values) => onChange(values));
    return () => subscription.unsubscribe();
  }, [watch, onChange]);
  return null;
};

export const SectionForm = ({ page, type, settings, categories, saving, onChange, onSave, onCancel }: SectionFormProps) => {
  const schema = useMemo(() => new ZodProvider(formSchema(type)), [type]);
  const formComponents = useMemo(() => {
    // On the category and product pages a products query can use "this page's category".
    const withCurrent = page === "category" || page === "product" ? [{ value: CURRENT_CATEGORY, label: "This page's category" }, ...categories] : categories;
    return {
      billboardImages: ImagesField,
      markdown: MarkdownField,
      category: optionsField(withCurrent, true),
      ratioPair: RatioPairField,
      slidesPair: SlidesPairField,
      maxWidthPx: MaxWidthField,
      code: CodeField,
      dataQueries: dataQueriesField(withCurrent, page),
    };
  }, [categories, page]);

  return (
    <AutoForm schema={schema} defaultValues={settings} formComponents={formComponents} onSubmit={onSave}>
      <ChangeListener onChange={onChange} />
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>Save</Button>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </AutoForm>
  );
};
