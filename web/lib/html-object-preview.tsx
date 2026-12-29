"use client";

import { useEffect, useState } from "react";

/** Blob URL for an isolated HTML document shown in `<object>`. */
export function useHtmlObjectUrl(html: string): string {
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!html) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(
      new Blob([html], { type: "text/html;charset=utf-8" }),
    );
    setUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [html]);

  return url;
}

type HtmlObjectPreviewProps = {
  html: string;
  title: string;
  className?: string;
};

/** Isolated HTML preview via `<object>` + blob URL (no nested document in the host page). */
export function HtmlObjectPreview({
  html,
  title,
  className,
}: HtmlObjectPreviewProps) {
  const url = useHtmlObjectUrl(html);

  if (!url) {
    return <div className={className} aria-busy="true" />;
  }

  return (
    <object title={title} type="text/html" data={url} className={className}>
      {title} sa nepodarilo zobraziť.
    </object>
  );
}
