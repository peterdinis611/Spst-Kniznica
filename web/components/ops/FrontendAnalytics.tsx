"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  analyticsOptedOut,
  bookIdFromPath,
  referrerHostFromDocument,
  sanitizeFrontendAnalyticsPayload,
  shouldSkipAnalyticsPath,
} from "@/lib/ops/frontend-analytics";

export function FrontendAnalytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastKey = useRef("");

  useEffect(() => {
    if (!pathname || shouldSkipAnalyticsPath(pathname) || analyticsOptedOut()) {
      return;
    }

    const query = searchParams.get("q")?.trim() ?? "";
    const key = `${pathname}?${query}`;
    if (lastKey.current === key) return;
    lastKey.current = key;

    const bookId = bookIdFromPath(pathname);
    const payload = sanitizeFrontendAnalyticsPayload({
      kind: query ? "search" : bookId ? "book_view" : "page_view",
      path: pathname,
      query: query || undefined,
      bookId,
      referrerHost: referrerHostFromDocument(),
    });
    if (!payload) return;

    void fetch("/api/ops/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      lastKey.current = "";
    });
  }, [pathname, searchParams]);

  return null;
}
