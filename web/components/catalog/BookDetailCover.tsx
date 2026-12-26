import { ViewTransition } from "react";
import { FlatCover } from "@/components/landing/FlatCover";
import { resolveBookCoverUrl } from "@/lib/catalog/covers";
import { cn } from "@/lib/utils";

type BookDetailCoverProps = {
  bookId?: string;
  title: string;
  author: string;
  accent: string;
  secondary: string;
  coverUrl?: string | null;
  isbn?: string | null;
  className?: string;
};

export function BookDetailCover({
  bookId,
  title,
  author,
  accent,
  secondary,
  coverUrl,
  isbn,
  className,
}: BookDetailCoverProps) {
  const resolved = resolveBookCoverUrl({ coverUrl, isbn });
  const cover = resolved ? (
    // biome-ignore lint/performance/noImgElement: external Open Library / CDN covers
    <img
      src={resolved}
      alt={`Obálka: ${title}`}
      className={cn(
        "aspect-[2/3] w-full object-cover shadow-[0_32px_64px_-44px_rgba(14,26,36,0.45)]",
        className,
      )}
      loading="lazy"
    />
  ) : (
    <FlatCover
      title={title}
      author={author}
      accent={accent}
      secondary={secondary}
      className={className}
    />
  );

  if (!bookId) return cover;

  return (
    <ViewTransition name={`book-cover-${bookId}`} share="morph" default="none">
      {cover}
    </ViewTransition>
  );
}
