"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  analyticsOptedOut,
  bookIdFromPath,
  referrerHostFromDocument,
  sanitizeFrontendAnalyticsPayload,
  shouldSkipAnalyticsPath,
} from "@/lib/ops/frontend-analytics";
import { hasAnalyticsConsent, subscribeConsent } from "@/lib/privacy/consent";

export function FrontendAnalytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastKey = useRef("");

  const allowed = useSyncExternalStore(
    subscribeConsent,
    () => hasAnalyticsConsent() && !analyticsOptedOut(),
    () => false,
  );

  useEffect(() => {
    if (
      !allowed ||
      !pathname ||
      shouldSkipAnalyticsPath(pathname) ||
      analyticsOptedOut()
    ) {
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
  }, [allowed, pathname, searchParams]);

  return null;
}
