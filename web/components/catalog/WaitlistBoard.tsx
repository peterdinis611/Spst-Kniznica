"use client";

import { useCallback, useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import { useBookSummaries } from "@/hooks/use-book-summaries";
import type { WaitlistEntry } from "@/lib/bookings";

import {
  leaveWaitlistAction,
  listStaffWaitlistAction,
  promoteWaitlistAction,
} from "@/lib/bookings";
import { Button } from "@/components/ui/button";

type CatalogRef = { id: string; title: string; author?: string };

export function WaitlistBoard({
  titles: seedTitles,
  getAccessToken,
  entraEnabled,
  heading = "Fronta čakateľov",
  allowPromote = true,
  initialEntries,
}: {
  titles?: Map<string, CatalogRef>;
  getAccessToken: () => Promise<string | null | undefined>;
  entraEnabled: boolean;
  heading?: string;
  allowPromote?: boolean;
  /** Storybook seed. When set, the staff waitlist action is skipped. */
  initialEntries?: WaitlistEntry[];
}) {
  const [entries, setEntries] = useState<WaitlistEntry[]>(initialEntries ?? []);
  const [optimisticEntries, removeOptimistic] = useOptimistic(
    entries,
    (current, id: string) => current.filter((entry) => entry.id !== id),
  );
  const [error, setError] = useState<string | null>(null);
  const [promotingBookId, setPromotingBookId] = useState<string | null>(null);
  const [mutating, startMutation] = useTransition();
  const load = useAction(listStaffWaitlistAction);
  const leave = useAction(leaveWaitlistAction);
  const promote = useAction(promoteWaitlistAction);

  const tokenGetter = useCallback(
    async () => (await getAccessToken()) ?? null,
    [getAccessToken],
  );

  const refresh = useCallback(async () => {
    const accessToken = await resolveActionAccessToken({
      entraEnabled,
      getAccessToken: tokenGetter,
    });
    const result = await load.executeAsync({ accessToken, limit: 200 });
    if (result?.data) setEntries(result.data);
    else if (result?.serverError) setError(result.serverError);
  }, [entraEnabled, tokenGetter, load]);

  useEffect(() => {
    if (initialEntries) return;
    void refresh();
  }, [refresh, initialEntries]);

  const summaryIds = useMemo(
    () => optimisticEntries.map((entry) => entry.bookId),
    [optimisticEntries],
  );
  const { catalog: summaryCatalog } = useBookSummaries(summaryIds);

  const titles = useMemo(() => {
    const map = new Map<string, CatalogRef>(seedTitles ?? []);
    for (const book of summaryCatalog) map.set(book.id, book);
    return map;
  }, [seedTitles, summaryCatalog]);

  const headingId = "staff-waitlist-heading";

  return (
    <section className="mt-10" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          id={headingId}
          className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase"
        >
          {heading} · {optimisticEntries.length}
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-none"
          disabled={load.isPending}
          onClick={() => void refresh()}
        >
          Obnoviť
        </Button>
      </div>

      {error ? (
        <p className="mt-2 text-sm text-stair-2" role="alert">
          {error}
        </p>
      ) : null}

      <ul
        className="mt-3 divide-y divide-rule border border-rule dark:divide-white/10 dark:border-white/10"
        aria-label={heading}
      >
        {load.isPending && optimisticEntries.length === 0 ? (
          <li className="px-4 py-3 text-sm text-muted-foreground">Načítavam…</li>
        ) : optimisticEntries.length === 0 ? (
          <li className="px-4 py-3 text-sm text-muted-foreground">
            Čakací zoznam je prázdny.
          </li>
        ) : (
          optimisticEntries.map((entry) => {
            const book = titles.get(entry.bookId);
            const isFirst =
              optimisticEntries.find((e) => e.bookId === entry.bookId)?.id ===
              entry.id;
            return (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-lg text-ink">
                    {book ? (
                      <Link href={`/books/${book.id}`}>{book.title}</Link>
                    ) : (
                      <span className="font-mono text-sm">{entry.bookId}</span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {entry.borrowerName} · {entry.borrowerEmail}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    pozícia #{entry.position} ·{" "}
                    {new Date(entry.createdAt).toLocaleString("sk-SK")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allowPromote && isFirst ? (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-none"
                      disabled={mutating && promotingBookId === entry.bookId}
                      onClick={() => {
                        setError(null);
                        setPromotingBookId(entry.bookId);
                        startMutation(async () => {
                          const accessToken = await resolveActionAccessToken({
                            entraEnabled,
                            getAccessToken: tokenGetter,
                          });
                          const result = await promote.executeAsync({
                            bookId: entry.bookId,
                            accessToken,
                          });
                          setPromotingBookId(null);
                          if (result?.serverError) {
                            setError(result.serverError);
                            return;
                          }
                          if (result?.data && !result.data.promoted) {
                            setError(
                              "Promote neprebehlo (žiadny čakateľ alebo plná kapacita).",
                            );
                          }
                          await refresh();
                        });
                      }}
                    >
                      Promote
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-none"
                    disabled={mutating}
                    onClick={() => {
                      startMutation(async () => {
                        removeOptimistic(entry.id);
                        const accessToken = await resolveActionAccessToken({
                          entraEnabled,
                          getAccessToken: tokenGetter,
                        });
                        await leave.executeAsync({ id: entry.id, accessToken });
                        setEntries((prev) =>
                          prev.filter((e) => e.id !== entry.id),
                        );
                      });
                    }}
                  >
                    Odstrániť
                  </Button>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
