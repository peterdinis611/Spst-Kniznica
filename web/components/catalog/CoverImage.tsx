"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { coverImageSrc } from "@/lib/catalog/covers";
import { cn } from "@/lib/utils";

type CoverImageStatus = "loading" | "loaded" | "error";

type CoverImageProps = {
  src: string;
  alt: string;
  title?: string;
  author?: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
  fallback?: ReactNode;
};

function isUsableCover(img: HTMLImageElement): boolean {
  return img.naturalWidth >= 3 && img.naturalHeight >= 3;
}

export function CoverImage({
  src,
  alt,
  title,
  author,
  className,
  compact = false,
  priority = false,
  fallback,
}: CoverImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<CoverImageStatus>("loading");
  const resolvedSrc = coverImageSrc(src);

  useEffect(() => {
    setStatus("loading");
    const img = imgRef.current;
    if (!img || img.getAttribute("src") !== resolvedSrc) return;
    if (!img.complete || img.naturalWidth === 0) return;
    setStatus(isUsableCover(img) ? "loaded" : "error");
  }, [resolvedSrc]);

  if (status === "error") {
    return fallback ?? (
      <CoverImagePlaceholder
        title={title}
        author={author}
        compact={compact}
        className={className}
        failed
      />
    );
  }

  return (
    <figure
      className={cn(
        "cover-image",
        compact ? "cover-image--compact" : "w-full",
        className,
      )}
      data-state={status}
      aria-busy={status === "loading"}
    >
      {/* biome-ignore lint/performance/noImgElement: external Open Library / CDN covers */}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: load/error are resource events */}
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        className="cover-image__photo"
        onLoad={(event) => {
          setStatus(isUsableCover(event.currentTarget) ? "loaded" : "error");
        }}
        onError={() => setStatus("error")}
      />
      <CoverImagePlaceholder
        title={title}
        author={author}
        compact={compact}
      />
    </figure>
  );
}

export function CoverImagePlaceholder({
  title,
  author,
  compact = false,
  className,
  failed = false,
}: {
  title?: string;
  author?: string;
  compact?: boolean;
  className?: string;
  failed?: boolean;
}) {
  return (
    <div
      className={cn(
        "cover-image__plate",
        compact && "cover-image__plate--compact",
        failed && "cover-image__plate--failed",
        className,
      )}
      aria-hidden
    >
      <span className="cover-image__grain" />
      <span className="cover-image__frame" />
      {failed ? null : <span className="cover-image__scan" />}
      <div className="cover-image__type">
        <p className="cover-image__kicker">
          {failed ? "Bez obálky" : compact ? "···" : "Obálka"}
        </p>
        {!compact && title ? (
          <p className="cover-image__title">{title}</p>
        ) : null}
        {!compact && author ? (
          <p className="cover-image__author">{author}</p>
        ) : null}
      </div>
    </div>
  );
}
