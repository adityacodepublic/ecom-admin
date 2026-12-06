"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Maximize2, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CURRENT_CATEGORY,
  sectionSettingsSchemas,
  type CustomField,
  type DataQuery,
  type PageKind,
} from "@/lib/home-layout";
import { CustomPropsEditor } from "./custom-props-editor";
import { DataQueriesEditor, type Option } from "./data-queries-field";
import { FieldsSchemaModal } from "./fields-schema-modal";
import { HtmlEditorModal, validateCustomHtml } from "./html-editor-modal";

interface CustomSectionFormProps {
  page: PageKind;
  settings: Record<string, unknown>;
  categories: Option[];
  saving: boolean;
  onChange: (settings: Record<string, unknown>) => void;
  onSave: (settings: Record<string, unknown>) => void;
  onCancel: () => void;
}

const codeClass =
  "w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function CustomSectionForm({ page, settings, categories, saving, onChange, onSave, onCancel }: CustomSectionFormProps) {
  const initialFields = Array.isArray(settings.fields) ? (settings.fields as CustomField[]) : [];
  const [title, setTitle] = useState(typeof settings.title === "string" ? settings.title : "");
  const [height, setHeight] = useState(String(settings.height ?? 400));
  const [html, setHtml] = useState(typeof settings.html === "string" ? settings.html : "");
  const [queries, setQueries] = useState<Record<string, DataQuery>>(
    settings.queries && typeof settings.queries === "object" ? (settings.queries as Record<string, DataQuery>) : {},
  );
  const [fields, setFields] = useState<CustomField[]>(initialFields);
  const [props, setProps] = useState<Record<string, unknown>>(
    settings.props && typeof settings.props === "object" && !Array.isArray(settings.props)
      ? (settings.props as Record<string, unknown>)
      : {},
  );
  const [advancedOpen, setAdvancedOpen] = useState(initialFields.length === 0);
  const [htmlModalOpen, setHtmlModalOpen] = useState(false);
  const [fieldsModalOpen, setFieldsModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        <p className="text-xs text-muted-foreground">Only shown here in the admin.</p>
        <Input
          id="custom-title"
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
          <p className="text-xs text-muted-foreground">
            Available in HTML as <code>STORE_DATA.props.&lt;key&gt;</code>.
          </p>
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
        <p className="text-xs text-muted-foreground">Used only while loading; the frame then auto-resizes up to 20,000 px.</p>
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
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium hover:bg-muted/40"
        >
          <span>Advanced: Code, queries &amp; schema</span>
          {advancedOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        </button>

        {advancedOpen && (
          <div className="space-y-4 border-t p-3">
            <div className="space-y-1.5">
              <Label>Queries</Label>
              <DataQueriesEditor
                value={queries}
                onChange={(nextQueries) => {
                  setQueries(nextQueries);
                  emit({ queries: nextQueries });
                }}
                categories={withCurrent}
                page={page}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="custom-html">HTML</Label>
                <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => setHtmlModalOpen(true)}>
                  <Maximize2 className="h-3.5 w-3.5" /> Maximize
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Inline &lt;style&gt; and &lt;script&gt;. Do not use vh units (the frame fits the content).
              </p>
              <textarea
                id="custom-html"
                rows={8}
                spellCheck={false}
                className={`${codeClass} ${htmlErrors.length > 0 ? "border-destructive" : ""}`}
                value={html}
                onChange={(e) => {
                  setHtml(e.target.value);
                  emit({ html: e.target.value });
                }}
              />
              {htmlErrors.length > 0 && <p className="text-xs text-destructive">{htmlErrors[0]}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Editable fields schema</Label>
              <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2">
                <span className="text-xs text-muted-foreground">
                  {fields.length === 0 ? "No editable fields defined" : `${fields.length} ${fields.length === 1 ? "field" : "fields"} configured`}
                </span>
                <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => setFieldsModalOpen(true)}>
                  <SlidersHorizontal className="h-3.5 w-3.5" /> {fields.length === 0 ? "Configure fields" : "Edit fields"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" disabled={saving || htmlErrors.length > 0}>
          Save
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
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
    </form>
  );
}
