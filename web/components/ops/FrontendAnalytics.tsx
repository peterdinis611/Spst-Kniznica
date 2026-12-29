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

    const send = () => {
      void fetch("/api/ops/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {
        lastKey.current = "";
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(send, { timeout: 2500 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timer = window.setTimeout(send, 400);
    return () => window.clearTimeout(timer);
  }, [pathname, searchParams]);

  return null;
}
