"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Code2, Database, Info, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CURRENT_CATEGORY,
  sectionSettingsSchemas,
  type CustomField,
  type DataQuery,
  type PageKind,
} from "@/lib/home-layout";
import { CustomPropsEditor } from "./custom-props-editor";
import type { Option } from "./data-queries-field";
import { FieldsSchemaModal } from "./fields-schema-modal";
import { HtmlEditorModal, validateCustomHtml } from "./html-editor-modal";
import { QueriesModal } from "./queries-modal";

interface CustomSectionFormProps {
  page: PageKind;
  settings: Record<string, unknown>;
  categories: Option[];
  saving: boolean;
  onChange: (settings: Record<string, unknown>) => void;
  onSave: (settings: Record<string, unknown>) => void;
  onCancel: () => void;
}

function serializeState(s: {
  title: string;
  height: string;
  html: string;
  queries: Record<string, DataQuery>;
  fields: CustomField[];
  props: Record<string, unknown>;
}) {
  return JSON.stringify(s);
}

export function CustomSectionForm({ page, settings, categories, saving, onChange, onSave, onCancel }: CustomSectionFormProps) {
  const initialFields = Array.isArray(settings.fields) ? (settings.fields as CustomField[]) : [];
  const initial = useMemo(
    () => ({
      title: typeof settings.title === "string" ? settings.title : "",
      height: String(settings.height ?? 400),
      html: typeof settings.html === "string" ? settings.html : "",
      queries:
        settings.queries && typeof settings.queries === "object"
          ? (settings.queries as Record<string, DataQuery>)
          : {},
      fields: initialFields,
      props:
        settings.props && typeof settings.props === "object" && !Array.isArray(settings.props)
          ? (settings.props as Record<string, unknown>)
          : {},
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [title, setTitle] = useState(initial.title);
  const [height, setHeight] = useState(initial.height);
  const [html, setHtml] = useState(initial.html);
  const [queries, setQueries] = useState<Record<string, DataQuery>>(initial.queries);
  const [fields, setFields] = useState<CustomField[]>(initial.fields);
  const [props, setProps] = useState<Record<string, unknown>>(initial.props);
  const [advancedOpen, setAdvancedOpen] = useState(initial.fields.length === 0);
  const [htmlModalOpen, setHtmlModalOpen] = useState(false);
  const [fieldsModalOpen, setFieldsModalOpen] = useState(false);
  const [queriesModalOpen, setQueriesModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialSnapshot = useMemo(() => serializeState(initial), [initial]);
  const isDirty = useMemo(
    () => serializeState({ title, height, html, queries, fields, props }) !== initialSnapshot,
    [title, height, html, queries, fields, props, initialSnapshot],
  );

  const htmlErrors = useMemo(() => validateCustomHtml(html), [html]);

  const withCurrent =
    page === "category" || page === "product" ? [{ value: CURRENT_CATEGORY, label: "This page's category" }, ...categories] : categories;

  const emit = (
    patch: Partial<{
      title: string;
      height: string;
      html: string;
      queries: Record<string, DataQuery>;
      fields: CustomField[];
      props: Record<string, unknown>;
    }>,
  ) => {
    onChange({
      title: patch.title ?? title,
      height: Number(patch.height ?? height) || 400,
      html: patch.html ?? html,
      queries: patch.queries ?? queries,
      fields: patch.fields ?? fields,
      props: patch.props ?? props,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (htmlErrors.length > 0) {
      setError(`HTML: ${htmlErrors[0]}`);
      return;
    }
    const candidate = {
      title: title || undefined,
      height: height === "" ? 400 : Number(height),
      html,
      queries,
      fields,
      props,
    };
    const checked = sectionSettingsSchemas.custom.safeParse(candidate);
    if (!checked.success) {
      const issue = checked.error.issues[0];
      setError(issue ? `${issue.path.join(".") || "Settings"}: ${issue.message}` : "Invalid settings");
      return;
    }
    setError(null);
    onSave(checked.data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="custom-title">Name</Label>
        <Input
          id="custom-title"
          placeholder="Admin label"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            emit({ title: e.target.value });
          }}
        />
      </div>

      {fields.length > 0 && (
        <div className="space-y-1.5">
          <Label>Content</Label>
          <CustomPropsEditor
            fields={fields}
            value={props}
            onChange={(nextProps) => {
              setProps(nextProps);
              emit({ props: nextProps });
            }}
          />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="custom-height">Initial placeholder height (px)</Label>
        <p className="text-xs text-muted-foreground">Auto-resizes to fit content after loading.</p>
        <Input
          id="custom-height"
          type="number"
          min={80}
          max={2000}
          className="max-w-[12rem]"
          value={height}
          onChange={(e) => {
            setHeight(e.target.value);
            emit({ height: e.target.value });
          }}
        />
      </div>

      <div className="rounded-lg border">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setAdvancedOpen((v) => !v);
            }
          }}
          className="flex cursor-pointer select-none items-center justify-between px-3 py-2.5 hover:bg-muted/40"
        >
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium">Advanced</span>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="How STORE_DATA, Editable fields, and Queries work"
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" onClick={(e) => e.stopPropagation()} className="w-[min(28rem,92vw)] space-y-3 text-xs">
                <p className="font-medium text-foreground">
                  Your HTML reads everything from <code>window.STORE_DATA</code>:
                </p>
                <pre className="overflow-x-auto rounded-md border bg-muted/50 p-2.5 font-mono text-[11px] leading-relaxed">
{`window.STORE_DATA
├── store:    { name, home }
├── category: { id, name, image, url }  (category page)
├── product:  { id, name, price, ... }  (product page)
├── queries:  { deals: [...], ... }     (from Queries)
└── props:    { heading: "...", ... }   (from Content form)`}
                </pre>
                <ul className="space-y-1.5 text-muted-foreground">
                  <li>
                    <strong className="text-foreground">store / category / product</strong>: Filled automatically by the storefront (<code>category</code> only on Category pages, <code>product</code> only on Product pages).
                  </li>
                  <li>
                    <strong className="text-foreground">Editable fields → props</strong>: Define inputs in <em>Editable fields</em> to generate the <em>Content</em> form above; saved values appear in <code>STORE_DATA.props.&lt;key&gt;</code>.
                  </li>
                  <li>
                    <strong className="text-foreground">Queries → queries</strong>: Fetch live products or categories from your catalog; results appear as arrays in <code>STORE_DATA.queries.&lt;name&gt;</code>.
                  </li>
                </ul>
              </PopoverContent>
            </Popover>
          </div>
          {advancedOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        </div>

        {advancedOpen && (
          <div className="space-y-3 border-t p-3">
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">HTML</p>
                <p className={`truncate text-xs ${htmlErrors.length > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                  {htmlErrors.length > 0 ? htmlErrors[0] : `${html.length.toLocaleString()} chars`}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => setHtmlModalOpen(true)}>
                <Code2 className="h-3.5 w-3.5" /> Edit HTML
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">Editable fields</p>
                <p className="truncate text-xs text-muted-foreground">
                  {fields.length === 0 ? "None" : `${fields.length} ${fields.length === 1 ? "field" : "fields"}`}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => setFieldsModalOpen(true)}>
                <SlidersHorizontal className="h-3.5 w-3.5" /> {fields.length === 0 ? "Add fields" : "Edit fields"}
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">Queries</p>
                <p className="truncate text-xs text-muted-foreground">
                  {Object.keys(queries).length === 0
                    ? "None"
                    : `${Object.keys(queries).length} ${Object.keys(queries).length === 1 ? "query" : "queries"}`}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => setQueriesModalOpen(true)}>
                <Database className="h-3.5 w-3.5" /> {Object.keys(queries).length === 0 ? "Add queries" : "Edit queries"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        {isDirty ? (
          <>
            <Button type="submit" disabled={saving || htmlErrors.length > 0}>
              Save
            </Button>
            <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Close
          </Button>
        )}
      </div>

      <HtmlEditorModal
        open={htmlModalOpen}
        initialValue={html}
        onClose={() => setHtmlModalOpen(false)}
        onSave={(nextHtml) => {
          setHtml(nextHtml);
          emit({ html: nextHtml });
        }}
      />

      <FieldsSchemaModal
        open={fieldsModalOpen}
        initialFields={fields}
        onClose={() => setFieldsModalOpen(false)}
        onSave={(nextFields) => {
          setFields(nextFields);
          emit({ fields: nextFields });
        }}
      />

      <QueriesModal
        open={queriesModalOpen}
        initialQueries={queries}
        categories={withCurrent}
        page={page}
        onClose={() => setQueriesModalOpen(false)}
        onSave={(nextQueries) => {
          setQueries(nextQueries);
          emit({ queries: nextQueries });
        }}
      />
    </form>
  );
}
