"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { ImagePlus, X } from "lucide-react";
import { toast } from "react-hot-toast";

import { MediaPicker } from "@/components/media/media-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { thumbUrl } from "@/lib/media";
import {
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  pageSeoInputSchema,
  type PageSeo,
  type StoreSeoSettings,
} from "@/lib/seo-settings";

export type SeoTarget = { type: "home" } | { type: "custom"; route: string };

interface PageSeoModalProps {
  storeId: string;
  target: SeoTarget;
  initial: PageSeo;
  onSaved: (seo: StoreSeoSettings) => void;
  onClose: () => void;
}

const getApiError = (error: unknown): string => {
  if (!axios.isAxiosError(error)) return "Could not save SEO settings.";
  const msg = error.response?.data?.error?.message;
  return typeof msg === "string" && msg ? msg : "Could not save SEO settings.";
};

export const PageSeoModal = ({ storeId, target, initial, onSaved, onClose }: PageSeoModalProps) => {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [ogImage, setOgImage] = useState(initial.ogImage ?? "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const label = target.type === "home" ? "Home page" : `/${target.route}`;
  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const trimmedImage = ogImage.trim();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = pageSeoInputSchema.safeParse({
      title: trimmedTitle,
      description: trimmedDescription,
      ogImage: trimmedImage,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid SEO settings.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      const payload =
        target.type === "home"
          ? { home: parsed.data }
          : { pages: { [target.route]: parsed.data } };
      const { data } = await axios.patch<{ seo: StoreSeoSettings }>(`/api/${storeId}/seo`, payload);
      onSaved(data.seo);
      toast.success(`SEO saved for ${label}.`);
      router.refresh();
      onClose();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`SEO: ${label}`}
      description="Optional search and social preview overrides. Leave fields blank to use the store defaults."
      isOpen
      onClose={() => {
        if (!saving) onClose();
      }}
      className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-title">Title</Label>
            <span className="text-xs text-muted-foreground">
              {trimmedTitle.length}/{SEO_TITLE_MAX}
            </span>
          </div>
          <Input
            id="seo-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError("");
            }}
            disabled={saving}
            maxLength={SEO_TITLE_MAX}
            placeholder={target.type === "home" ? "Leave blank for store name" : "Leave blank for page name"}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-description">Meta description</Label>
            <span className="text-xs text-muted-foreground">
              {trimmedDescription.length}/{SEO_DESCRIPTION_MAX}
            </span>
          </div>
          <textarea
            id="seo-description"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setError("");
            }}
            disabled={saving}
            maxLength={SEO_DESCRIPTION_MAX}
            placeholder="Brief summary shown in search results and link previews"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <div className="space-y-2">
          <Label>Social image (og:image)</Label>
          <div className="flex items-center gap-3">
            {trimmedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbUrl(trimmedImage, 192)}
                alt="Social preview"
                className="h-16 w-28 shrink-0 rounded-md border bg-muted object-cover"
              />
            ) : (
              <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                Default
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => setPickerOpen(true)}
              >
                <ImagePlus className="mr-1.5 h-4 w-4" />
                {trimmedImage ? "Change image" : "Choose image"}
              </Button>
              {trimmedImage && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => setOgImage("")}
                >
                  <X className="mr-1.5 h-4 w-4" />
                  Clear
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Shown when shared on social apps. Leave empty to use the store logo.
          </p>
        </div>

        {error && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>

      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        multiple={false}
        existingUrls={[]}
        onSelect={(items) => {
          if (items[0]) {
            setOgImage(items[0].url);
            setError("");
          }
        }}
      />
    </Modal>
  );
};
