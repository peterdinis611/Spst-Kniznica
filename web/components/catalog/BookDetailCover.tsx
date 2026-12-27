import { ViewTransition } from "react";
import { CoverImage } from "@/components/catalog/CoverImage";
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
  const fallback = (
    <FlatCover
      title={title}
      author={author}
      accent={accent}
      secondary={secondary}
      className={className}
    />
  );
  const cover = resolved ? (
    <CoverImage
      src={resolved}
      alt={`Obálka: ${title}`}
      title={title}
      author={author}
      priority
      fallback={fallback}
      className={cn(
        "shadow-[0_32px_64px_-44px_rgba(14,26,36,0.45)]",
        className,
      )}
    />
  ) : (
    fallback
  );

  if (!bookId) return cover;

  return (
    <ViewTransition name={`book-cover-${bookId}`} share="morph" default="none">
      {cover}
    </ViewTransition>
  );
}
