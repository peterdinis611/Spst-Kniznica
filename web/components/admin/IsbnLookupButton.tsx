"use client";

import { useState } from "react";
import { useNotify } from "react-admin";
import { useFormContext } from "react-hook-form";
import Button from "@mui/material/Button";
import { adminHttp } from "@/lib/admin/http";
import type {
  BookExistenceLookupResult,
  OnlineBookHit,
} from "@/lib/admin/book-existence";
import {
  existenceVerdict,
  lookupExistPath,
} from "@/lib/admin/book-existence";

type IsbnLookupResult = {
  isbn: string;
  title?: string | null;
  subtitle?: string | null;
  authors?: string | null;
  publisher?: string | null;
  publishedYear?: number | null;
  language?: string | null;
  pageCount?: number | null;
  description?: string | null;
  coverUrl?: string | null;
  source?: string;
};

function fillFromOnline(
  data: IsbnLookupResult | OnlineBookHit,
  setValue: ReturnType<typeof useFormContext>["setValue"],
) {
  if ("title" in data && data.title) {
    setValue("title", data.title, { shouldDirty: true });
  }
  if ("subtitle" in data && data.subtitle) {
    setValue("subtitle", data.subtitle, { shouldDirty: true });
  }
  if ("publisher" in data && data.publisher) {
    setValue("publisher", data.publisher, { shouldDirty: true });
  }
  if ("publishedYear" in data && data.publishedYear != null) {
    setValue("publishedYear", data.publishedYear, { shouldDirty: true });
  }
  if ("language" in data && data.language) {
    setValue("language", data.language, { shouldDirty: true });
  }
  if ("pageCount" in data && data.pageCount != null) {
    setValue("pageCount", data.pageCount, { shouldDirty: true });
  }
  if ("description" in data && data.description) {
    setValue("description", data.description, { shouldDirty: true });
  }
  if (data.coverUrl) setValue("coverUrl", data.coverUrl, { shouldDirty: true });
  if (data.isbn) setValue("isbn", data.isbn, { shouldDirty: true });
}

export function IsbnLookupButton() {
  const notify = useNotify();
  const { getValues, setValue } = useFormContext();
  const [busy, setBusy] = useState(false);

  async function lookup() {
    const isbn = String(getValues("isbn") ?? "").trim();
    if (!isbn) {
      notify("Najprv zadaj ISBN", { type: "warning" });
      return;
    }
    setBusy(true);
    try {
      const existence = await adminHttp<BookExistenceLookupResult>(
        lookupExistPath(isbn),
      );
      const verdict = existenceVerdict(existence);

      if (existence.catalogExists) {
        const hit = existence.catalogMatches[0];
        notify(
          hit
            ? `Vo fonde už je: ${hit.title}`
            : "Táto kniha už je v katalógu",
          { type: "warning" },
        );
      }

      try {
        const data = await adminHttp<IsbnLookupResult>(
          `/api/books/lookup/isbn/${encodeURIComponent(isbn)}`,
        );
        fillFromOnline(data, setValue);
        notify(
          existence.catalogExists
            ? `Online nájdené (${data.source ?? "Open Library"}) · vo fonde už je`
            : `Načítané z ${data.source ?? "Open Library"} · vo fonde zatiaľ nie je`,
          { type: existence.catalogExists ? "warning" : "success" },
        );
      } catch {
        const online = existence.onlineMatches[0];
        if (online) fillFromOnline(online, setValue);
        notify(
          existence.onlineExists
            ? verdict.detail
            : "Online sa táto kniha nenašla",
          { type: existence.onlineExists ? "info" : "warning" },
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Vyhľadanie ISBN zlyhalo", {
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="small"
      variant="outlined"
      disabled={busy}
      onClick={() => void lookup()}
      sx={{ borderRadius: 0, mt: 1 }}
    >
      {busy ? "Hľadám…" : "Načítať a overiť online"}
    </Button>
  );
}
