"use client";

import { useEffect, useState } from "react";

import { useMounted } from "@/hooks/use-mounted";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import { MediaPicker } from "@/components/media/media-picker";
import type { MediaItem } from "@/lib/media";
import { parseVideoUrl } from "@/lib/video";
import { ChevronRight, ChevronLeft, ChevronUp, ChevronDown, ImagePlus, Play, Trash } from "lucide-react";

interface BillboardOrderedImage {
  url: string;
  order: number;
  href?: string;
  alt?: string;
  width?: number;
  height?: number;
}

interface BillboardImageUploadProps {
  disabled?: boolean;
  onChange: (value: BillboardOrderedImage[]) => void;
  value: BillboardOrderedImage[];
}

const sortByOrder = (images: BillboardOrderedImage[]) =>
  [...images].sort((a, b) => a.order - b.order);

const renumberImages = (images: BillboardOrderedImage[]) =>
  images.map((img, index) => ({ ...img, order: index + 1 }));

const BillboardImageUpload: React.FC<BillboardImageUploadProps> = ({
  disabled,
  onChange,
  value,
}) => {
  const isMounted = useMounted();
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    const currentImages = sortByOrder(value || []);
    const newImages = renumberImages([...currentImages]);
    onChange(newImages);
  }, []);

  // Called by the picker. Picking the same image twice is not allowed (the url is the key).
  const onPick = (items: MediaItem[]) => {
    const currentImages = sortByOrder(value || []);
    const have = new Set(currentImages.map((i) => i.url));
    const added = items
      .filter((i) => !have.has(i.url))
      .map((i) => {
        const alt = i.alt?.trim();
        return { url: i.url, order: 0, href: "", ...(alt ? { alt } : {}) };
      });
    onChange(renumberImages([...currentImages, ...added]));
  };

  const onRemove = (url: string) => {
    const filtered = sortByOrder(value).filter((img) => img.url !== url);
    onChange(renumberImages(filtered));
  };

  const onHrefChange = (url: string, newHref: string) => {
    const updated = sortByOrder(value).map((img) =>
      img.url === url ? { ...img, href: newHref } : img
    );
    onChange(updated);
  };

  const moveImageUp = (index: number) => {
    if (index === 0) return;
    const sorted = sortByOrder(value);
    [sorted[index - 1], sorted[index]] = [sorted[index], sorted[index - 1]];
    onChange(renumberImages(sorted));
  };

  const moveImageDown = (index: number) => {
    const sorted = sortByOrder(value);
    if (index === sorted.length - 1) return;
    [sorted[index], sorted[index + 1]] = [sorted[index + 1], sorted[index]];
    onChange(renumberImages(sorted));
  };

  if (!isMounted) {
    return null;
  }

  const sortedImages = renumberImages(sortByOrder(value || []));

  return (
    <div className="space-y-10 py-2">
      <Button type="button" disabled={disabled} variant="secondary" onClick={() => setPickerOpen(true)}>
        <ImagePlus className="h-4 w-4 mr-2" />
        Add media
      </Button>
      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        multiple
        allowVideo
        existingUrls={sortedImages.map((i) => i.url)}
        onSelect={onPick}
      />
      <div className="mb-2 mt-5 flex flex-wrap gap-4">
        {sortedImages.map((image, index) => {
          const video = parseVideoUrl(image.url);
          return (
            <div
              key={image.url}
              className="relative w-[400px] rounded-lg overflow-hidden border"
            >
              <div className="relative w-full h-[200px]">
                <div className="z-10 absolute top-2 right-2">
                  <Button
                    type="button"
                    onClick={() => onRemove(image.url)}
                    variant="destructive"
                    size="sm"
                    disabled={disabled}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>
                {video ? (
                  <div className="relative flex h-full w-full items-center justify-center bg-zinc-900 text-white">
                    {video.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={video.thumbnailUrl} alt="Video thumbnail" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-sm text-zinc-300">{video.label} video</span>
                    )}
                    <span className="pointer-events-none absolute flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white shadow">
                      <Play className="ml-0.5 h-6 w-6 fill-current" />
                    </span>
                    <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 text-xs font-medium text-white">
                      {video.kind === "direct" ? "Video" : `Video · ${video.label}`}
                    </span>
                  </div>
                ) : (
                  <Image
                    fill
                    className="object-cover"
                    alt={image.alt || "Image"}
                    src={image.url}
                  />
                )}
              </div>
              {sortedImages.length > 1 && (
                <div className="h-[40px] flex items-center justify-center gap-2 mt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="p-2 rounded-lg"
                    disabled={disabled || index === 0}
                    onClick={() => moveImageUp(index)}
                  >
                    <ChevronLeft className="hidden md:block h-5 w-5" />
                    <ChevronUp className="block md:hidden h-5 w-5" />
                  </Button>
                  <span className="text-sm font-medium min-w-[20px] text-center">
                    {image.order}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="p-2 rounded-lg"
                    disabled={disabled || index === sortedImages.length - 1}
                    onClick={() => moveImageDown(index)}
                  >
                    <ChevronRight className="hidden md:block h-5 w-5" />
                    <ChevronDown className="block md:hidden h-5 w-5" />
                  </Button>
                </div>
              )}
              {video ? (
                <div className="p-3 text-xs text-muted-foreground">
                  Video slides play inline when clicked.
                </div>
              ) : (
                <div className="p-3">
                  <div className="text-foreground/80 mb-0.5 text-sm">
                    Destination page (optional)
                  </div>
                  <Input
                    type="text"
                    placeholder="e.g. https://example.com/product"
                    value={image.href || ""}
                    onChange={(e) => onHrefChange(image.url, e.target.value)}
                    disabled={disabled}
                    className="text-sm"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default BillboardImageUpload;
