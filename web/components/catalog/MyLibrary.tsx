"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAction } from "next-safe-action/hooks";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Clock,
  Heart,
  Hourglass,
  Ticket,
} from "@/components/icons";
import { SignInRequiredNotice } from "@/components/auth/NotAuthorizedNotice";
import { useAuth } from "@/components/auth/AuthProvider";
import { CatalogBreadcrumb } from "@/components/catalog/CatalogBreadcrumb";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { LoanCalendar } from "@/components/catalog/LoanCalendar";
import { resolveActionAccessToken } from "@/lib/auth/access-token";
import type {
  DeskBooking,
  FavoriteBook,
  LoanPolicy,
  ReaderCalendar,
  ReaderFine,
  ReaderNotice,
  WaitlistEntry,
} from "@/lib/bookings";
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABEL,
  cancelBookingAction,
  duePhrase,
  formatDeskDate,
  addFavoriteAction,
  getLoanPolicyAction,
  eraseMyPrivacyAction,
  exportMyPrivacyAction,
  getMyCalendarAction,
  listFavoritesAction,
  listMyFinesAction,
  listMyNotificationsAction,
  listMyWaitlistAction,
  markNotificationReadAction,
  leaveWaitlistAction,
  renewBookingAction,
} from "@/lib/bookings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";

type CatalogRef = { id: string; title: string; author: string };

const DEFAULT_FAVORITES_LIST = "Obľúbené";
const ALL_LISTS = "__all__";

export type MyLibraryProps = {
  initialBookings: DeskBooking[];
  catalog: CatalogRef[];
  /** When set (Storybook), seed list chips without calling favorites API. */
  initialFavorites?: FavoriteBook[];
};

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const pageShow = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.1, delayChildren: 0.06 },
  },
};

const rise = {
  hidden: { opacity: 0, y: 22 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: EASE_OUT },
  },
};

const listStagger = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.07, delayChildren: 0.04 },
  },
};

const listItem = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: EASE_OUT },
  },
};

function padCount(n: number) {
  return String(n).padStart(2, "0");
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden border border-dashed border-rule/80 bg-paper-deep/40 px-5 py-10 text-center dark:border-white/12 dark:bg-white/[0.02]">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        aria-hidden
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--rule) 70%, transparent) 1px, transparent 0)",
          backgroundSize: "18px 18px",
          maskImage:
            "radial-gradient(ellipse 70% 60% at 50% 40%, black 20%, transparent 75%)",
        }}
      />
      <div className="relative mx-auto flex size-12 items-center justify-center border border-rule bg-paper text-sage dark:border-white/15 dark:bg-ink/40">
        {icon}
      </div>
      <p className="relative mt-4 font-display text-xl text-ink">{title}</p>
      <p className="relative mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>
      {action ? <div className="relative mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

function SectionShell({
  id,
  title,
  count,
  accent,
  children,
  className,
}: {
  id: string;
  title: string;
  count?: number;
  accent?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section
      variants={rise}
      aria-labelledby={id}
      className={cn(
        "group relative overflow-hidden border border-rule bg-paper/60 dark:border-white/10 dark:bg-white/[0.02]",
        className,
      )}
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-[3px] transition-colors duration-300",
          accent ? "bg-accent" : "bg-sage/70 group-hover:bg-sage",
        )}
        aria-hidden
      />
      <div className="flex items-end justify-between gap-3 border-b border-rule px-5 py-4 pl-6 dark:border-white/10">
        <h2
          id={id}
          className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase"
        >
          {title}
        </h2>
        {typeof count === "number" ? (
          <span
            className={cn(
              "font-display text-3xl leading-none tabular-nums",
              accent ? "text-accent" : "text-ink",
            )}
          >
            {padCount(count)}
          </span>
        ) : null}
      </div>
      <div className="px-5 py-4 pl-6">{children}</div>
    </motion.section>
  );
}

export function MyLibrary({
  initialBookings,
  catalog,
  initialFavorites,
}: MyLibraryProps) {
  const { user, getAccessToken, ready, entraEnabled } = useAuth();
  const reduceMotion = useReducedMotion();
  const [motionReady, setMotionReady] = useState(false);
  const seededFavorites = initialFavorites !== undefined;
  const [bookings, setBookings] = useState(initialBookings);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [fines, setFines] = useState<ReaderFine[]>([]);
  const [notices, setNotices] = useState<ReaderNotice[]>([]);
  const [favorites, setFavorites] = useState<FavoriteBook[]>(
    initialFavorites ?? [],
  );
  const [policy, setPolicy] = useState<LoanPolicy | null>(null);
  const [calendar, setCalendar] = useState<ReaderCalendar | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const titles = useMemo(
    () => new Map(catalog.map((item) => [item.id, item])),
    [catalog],
  );
  const maxRenewals = policy?.maxRenewals ?? 1;

  const cancel = useAction(cancelBookingAction);
  const renew = useAction(renewBookingAction);
  const loadWaitlist = useAction(listMyWaitlistAction);
  const loadFines = useAction(listMyFinesAction);
  const loadNotices = useAction(listMyNotificationsAction);
  const markNotice = useAction(markNotificationReadAction);
  const leaveWait = useAction(leaveWaitlistAction);
  const loadFavorites = useAction(listFavoritesAction);
  const loadPolicy = useAction(getLoanPolicyAction);
  const loadCalendar = useAction(getMyCalendarAction);
  const exportPrivacy = useAction(exportMyPrivacyAction);
  const erasePrivacy = useAction(eraseMyPrivacyAction);
  const addFavorite = useAction(addFavoriteAction);

  // Recommended / reading lists: ListName chips derived from existing favorites.
  const [activeList, setActiveList] = useState<string>(ALL_LISTS);
  const [extraLists, setExtraLists] = useState<string[]>([]);
  const [newListName, setNewListName] = useState("");
  const [pickBookId, setPickBookId] = useState("");

  const listNames = useMemo(() => {
    const names = new Set<string>([DEFAULT_FAVORITES_LIST, ...extraLists]);
    for (const fav of favorites) names.add(fav.listName || DEFAULT_FAVORITES_LIST);
    return [...names];
  }, [favorites, extraLists]);
  const visibleFavorites = useMemo(
    () =>
      activeList === ALL_LISTS
        ? favorites
        : favorites.filter(
            (f) => (f.listName || DEFAULT_FAVORITES_LIST) === activeList,
          ),
    [favorites, activeList],
  );
  const targetList = activeList === ALL_LISTS ? DEFAULT_FAVORITES_LIST : activeList;

  function createList() {
    const name = newListName.trim().slice(0, 120);
    if (!name) return;
    setExtraLists((prev) => (prev.includes(name) ? prev : [...prev, name]));
    setActiveList(name);
    setNewListName("");
  }

  async function addToList() {
    if (!pickBookId) return;
    const accessToken = await resolveActionAccessToken({
      entraEnabled,
      getAccessToken,
    });
    const result = await addFavorite.executeAsync({
      bookId: pickBookId,
      listName: targetList,
      accessToken,
    });
    if (result?.data) {
      const saved = result.data;
      setFavorites((prev) =>
        prev.some((f) => f.id === saved.id) ? prev : [saved, ...prev],
      );
      const book = titles.get(pickBookId);
      toast.favorited({
        description: `Uložené do zoznamu ${targetList}.`,
        book: book
          ? { title: book.title, author: book.author }
          : undefined,
        meta: [{ label: "Zoznam", value: targetList }],
      });
      setPickBookId("");
    } else if (result?.serverError) {
      toast.error({
        title: "Obľúbené sa nepodarilo uložiť",
        description: result.serverError,
      });
    }
  }

  useEffect(() => {
    setMotionReady(true);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload library data when auth inputs change
  useEffect(() => {
    if (!user?.isAuthenticated) return;
    void (async () => {
      const accessToken = await resolveActionAccessToken({
        entraEnabled,
        getAccessToken,
      });
      loadWaitlist.execute({ accessToken });
      loadFines.execute({ accessToken });
      loadNotices.execute({ accessToken });
      if (!seededFavorites) {
        loadFavorites.execute({ accessToken });
      }
      loadPolicy.execute({ accessToken });
      loadCalendar.execute({ accessToken });
    })();
  }, [user?.isAuthenticated, entraEnabled, getAccessToken, seededFavorites]);

  useEffect(() => {
    if (loadWaitlist.result.data) setWaitlist(loadWaitlist.result.data);
  }, [loadWaitlist.result.data]);

  useEffect(() => {
    if (loadFines.result.data) setFines(loadFines.result.data);
  }, [loadFines.result.data]);

  useEffect(() => {
    if (loadNotices.result.data) setNotices(loadNotices.result.data);
  }, [loadNotices.result.data]);

  useEffect(() => {
    if (seededFavorites) return;
    if (loadFavorites.result.data) setFavorites(loadFavorites.result.data);
  }, [loadFavorites.result.data, seededFavorites]);

  useEffect(() => {
    if (loadPolicy.result.data) setPolicy(loadPolicy.result.data);
  }, [loadPolicy.result.data]);

  useEffect(() => {
    if (loadCalendar.result.data) setCalendar(loadCalendar.result.data);
  }, [loadCalendar.result.data]);

  const open = bookings.filter(
    (b) =>
      b.status === BOOKING_STATUS.reserved ||
      b.status === BOOKING_STATUS.active ||
      b.status === BOOKING_STATUS.overdue,
  );
  const history = bookings.filter(
    (b) =>
      b.status === BOOKING_STATUS.returned ||
      b.status === BOOKING_STATUS.cancelled,
  );

  const stats = [
    { label: "Otvorené", value: open.length, tone: "default" as const },
    { label: "Čakanie", value: waitlist.length, tone: "default" as const },
    { label: "Obľúbené", value: favorites.length, tone: "accent" as const },
    { label: "História", value: history.length, tone: "default" as const },
  ];

  async function withToken() {
    return resolveActionAccessToken({ entraEnabled, getAccessToken });
  }

  async function onCancel(id: string) {
    setPendingId(id);
    setError(null);
    const accessToken = await withToken();
    const result = await cancel.executeAsync({ id, accessToken });
    setPendingId(null);
    if (result?.data) {
      const previous = bookings.find((b) => b.id === id);
      setBookings((prev) => prev.map((b) => (b.id === id ? result.data! : b)));
      toast.cancelled({
        description: "Rezervácia bola zrušená a fond sa uvoľnil.",
        book: previous?.bookTitle
          ? {
              title: previous.bookTitle,
              author: previous.bookAuthor ?? undefined,
            }
          : undefined,
      });
    } else if (result?.serverError) {
      setError(result.serverError);
      toast.error({
        title: "Lístok sa nepodarilo zrušiť",
        description: result.serverError,
      });
    }
  }

  async function onRenew(id: string) {
    setPendingId(id);
    setError(null);
    const accessToken = await withToken();
    const result = await renew.executeAsync({ id, accessToken });
    setPendingId(null);
    if (result?.data) {
      const previous = bookings.find((b) => b.id === id);
      setBookings((prev) => prev.map((b) => (b.id === id ? result.data! : b)));
      toast.renewed({
        description: "Nový termín je uložený na lístku.",
        book: previous?.bookTitle
          ? {
              title: previous.bookTitle,
              author: previous.bookAuthor ?? undefined,
            }
          : undefined,
        meta: [{ label: "Termín", value: formatDeskDate(result.data.dueDate) }],
      });
    } else if (result?.serverError) {
      setError(result.serverError);
      toast.error({
        title: "Predĺženie zlyhalo",
        description: result.serverError,
      });
    }
  }

  if (!ready) {
    return <CatalogSkeleton rows={4} variant="library" />;
  }

  if (!user?.isAuthenticated) {
    return (
      <SignInRequiredNotice
        eyebrow="Moja knižnica"
        title="Prihlásenie je povinné"
        description="Prihlás sa, aby si videl svoje výpožičky, termíny a obľúbené."
      />
    );
  }

  return (
    <motion.div
      variants={!motionReady || reduceMotion ? undefined : pageShow}
      initial={!motionReady || reduceMotion ? false : "hidden"}
      animate={!motionReady || reduceMotion ? undefined : "show"}
    >
      <CatalogBreadcrumb
        items={[{ label: "Katalóg", href: "/books" }, { label: "Moja knižnica" }]}
      />

      <div className="mt-4 grid items-end gap-8 border-b border-rule pb-8 md:grid-cols-[1.35fr_0.65fr] dark:border-white/10">
        <motion.header variants={rise}>
          <p className="font-mono text-[10px] tracking-[0.22em] text-sage uppercase">
            Čitateľský pult
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4.2rem)] leading-[0.95] tracking-tight text-ink">
            Moja knižnica
            <span className="text-accent">.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Otvorené lístky, história, čakací zoznam a obľúbené tituly — všetko na
            jednom mieste.
          </p>
          <p className="mt-4">
            <Link
              href="/library/calendar"
              className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-sage uppercase underline-offset-4 hover:underline"
            >
              Kalendár termínov
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </p>
        </motion.header>

        <motion.div
          variants={rise}
          className="grid grid-cols-2 border border-rule dark:border-white/10"
        >
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={cn(
                "px-3 py-3.5 sm:px-4 sm:py-4",
                index % 2 === 0 && "border-r border-rule dark:border-white/10",
                index < 2 && "border-b border-rule dark:border-white/10",
                stat.tone === "accent" && "bg-accent text-accent-foreground",
              )}
            >
              <p
                className={cn(
                  "font-mono text-[10px] leading-tight tracking-[0.14em] uppercase sm:tracking-[0.18em]",
                  stat.tone === "accent"
                    ? "text-accent-foreground/80"
                    : "text-muted-foreground",
                )}
              >
                {stat.label}
              </p>
              <p className="mt-2 font-display text-[clamp(1.75rem,5vw,2.25rem)] leading-none tabular-nums">
                {padCount(stat.value)}
              </p>
            </div>
          ))}
        </motion.div>
      </div>

      {error ? (
        <motion.p
          variants={rise}
          className="mt-4 text-sm text-stair-2"
          role="alert"
        >
          {error}
        </motion.p>
      ) : null}

      <motion.div variants={rise} className="mt-8">
        {calendar ? (
          <LoanCalendar
            calendar={calendar}
            compact
            openingHours={policy?.openingHours}
            onChanged={() => {
              void (async () => {
                const accessToken = await withToken();
                loadCalendar.execute({ accessToken });
              })();
            }}
          />
        ) : loadCalendar.isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : null}
      </motion.div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <SectionShell
          id="library-open-heading"
          title="Otvorené"
          count={open.length}
          accent={open.some((b) => b.status === BOOKING_STATUS.overdue)}
          className="lg:col-span-2"
        >
          {open.length === 0 ? (
            <EmptyState
              icon={<Ticket className="size-5" aria-hidden />}
              title="Žiadne otvorené výpožičky"
              description="Keď si rezervuješ alebo vypožičiaš knihu, lístok sa objaví tu."
              action={
                <Button
                  render={<Link href="/books" prefetch="navigation" />}
                  className="rounded-none bg-accent text-accent-foreground hover:bg-accent-deep"
                >
                  Do katalógu
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              }
            />
          ) : (
            <motion.ul
              variants={!motionReady || reduceMotion ? undefined : listStagger}
              initial={!motionReady || reduceMotion ? false : "hidden"}
              animate={!motionReady || reduceMotion ? undefined : "show"}
              className="divide-y divide-rule dark:divide-white/10"
              aria-label="Otvorené výpožičky"
            >
              {open.map((booking) => {
                const book = titles.get(booking.bookId);
                const busy = pendingId === booking.id;
                const overdue = booking.status === BOOKING_STATUS.overdue;
                return (
                  <motion.li
                    key={booking.id}
                    variants={listItem}
                    className="flex flex-col gap-4 py-5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-none",
                          overdue && "border-stair-2 text-stair-2",
                        )}
                      >
                        {BOOKING_STATUS_LABEL[booking.status as 0 | 1 | 2 | 3 | 4]}
                      </Badge>
                      <p className="mt-2 line-clamp-2 font-display text-[clamp(1.15rem,3.5vw,1.5rem)] leading-snug text-ink transition-colors hover:text-sage">
                        {book ? (
                          <Link href={`/books/${book.id}`}>{book.title}</Link>
                        ) : booking.bookTitle ? (
                          <Link href={`/books/${booking.bookId}`}>
                            {booking.bookTitle}
                          </Link>
                        ) : (
                          "Titul"
                        )}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock className="size-3.5 shrink-0" aria-hidden />
                        {duePhrase(
                          booking.dueDate,
                          booking.status as 0 | 1 | 2 | 3 | 4,
                        )}{" "}
                        · {formatDeskDate(booking.dueDate)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {booking.status === BOOKING_STATUS.reserved ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          className="rounded-none"
                          onClick={() => void onCancel(booking.id)}
                        >
                          Zrušiť rezerváciu
                        </Button>
                      ) : null}
                      {booking.status === BOOKING_STATUS.active ||
                      booking.status === BOOKING_STATUS.overdue ? (
                        booking.renewalCount >= maxRenewals ? (
                          <p className="self-center text-xs text-muted-foreground">
                            Limit predĺžení vyčerpaný ({booking.renewalCount}/
                            {maxRenewals})
                          </p>
                        ) : (
                          <Button
                            type="button"
                            disabled={busy}
                            className="rounded-none bg-accent text-accent-foreground hover:bg-accent-deep"
                            onClick={() => void onRenew(booking.id)}
                          >
                            Predĺžiť výpožičku
                            <ArrowRight className="size-4" aria-hidden />
                          </Button>
                        )
                      ) : null}
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-notices-heading"
          title="Oznámenia"
          count={notices.filter((n) => !n.readAt).length}
        >
          {notices.length === 0 ? (
            <EmptyState
              icon={<Clock className="size-5" aria-hidden />}
              title="Žiadne nové správy"
              description="Tu uvidíš pripomienky termínu, rezervácie z čakania a pokuty."
            />
          ) : (
            <ul className="divide-y divide-rule dark:divide-white/10">
              {notices.map((notice) => (
                <li key={notice.id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-display text-lg text-ink">{notice.title}</p>
                    <p className="text-sm text-muted-foreground">{notice.body}</p>
                  </div>
                  {!notice.readAt ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-none"
                      onClick={() => {
                        void markNotice.executeAsync({ id: notice.id }).then(() => {
                          setNotices((prev) =>
                            prev.map((row) =>
                              row.id === notice.id
                                ? { ...row, readAt: new Date().toISOString() }
                                : row,
                            ),
                          );
                        });
                      }}
                    >
                      Prečítané
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-fines-heading"
          title="Pokuty"
          count={fines.filter((f) => !f.paid && !f.waived && f.amount > 0).length}
        >
          {fines.filter((f) => f.amount > 0).length === 0 ? (
            <EmptyState
              icon={<Ticket className="size-5" aria-hidden />}
              title="Bez pokút"
              description="Pri včasnom vrátení sa pokuta nepočíta."
            />
          ) : (
            <ul className="divide-y divide-rule dark:divide-white/10">
              {fines
                .filter((f) => f.amount > 0)
                .map((fine) => (
                  <li key={fine.bookingId} className="flex justify-between gap-3 py-3">
                    <span className="font-display text-lg text-ink">
                      {fine.bookTitle || "Výpožička"}
                    </span>
                    <span className="font-mono text-sm text-ink">
                      {fine.amount.toFixed(2)} €
                      {fine.paid ? " · uhradené" : fine.waived ? " · odpustené" : ""}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-waitlist-heading"
          title="Čakací zoznam"
          count={waitlist.length}
        >
          {waitlist.length === 0 && loadWaitlist.isPending ? (
            <div className="space-y-2" aria-hidden>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : waitlist.length === 0 ? (
            <EmptyState
              icon={<Hourglass className="size-5" aria-hidden />}
              title="Nie si v poradovníku"
              description="Ak je titul vypožičaný, môžeš sa zaradiť do čakacieho zoznamu z detailu knihy."
            />
          ) : (
            <motion.ul
              variants={!motionReady || reduceMotion ? undefined : listStagger}
              initial={!motionReady || reduceMotion ? false : "hidden"}
              animate={!motionReady || reduceMotion ? undefined : "show"}
              className="space-y-3"
              aria-label="Čakací zoznam"
            >
              {waitlist.map((entry) => {
                const book = titles.get(entry.bookId);
                return (
                  <motion.li
                    key={entry.id}
                    variants={listItem}
                    whileHover={reduceMotion ? undefined : { x: 3 }}
                    className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-paper-deep/50 px-4 py-3 transition-colors hover:border-sage dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div>
                      <p className="font-display text-lg text-ink">
                        {book?.title ?? entry.bookId}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        pozícia #{entry.position}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-none"
                      onClick={async () => {
                        const accessToken = await withToken();
                        const left = await leaveWait.executeAsync({
                          id: entry.id,
                          accessToken,
                        });
                        if (left?.serverError) {
                          toast.error({
                            title: "Frontu sa nepodarilo opustiť",
                            description: left.serverError,
                            book: book
                              ? { title: book.title, author: book.author }
                              : undefined,
                          });
                          return;
                        }
                        setWaitlist((prev) =>
                          prev.filter((w) => w.id !== entry.id),
                        );
                        toast.cancelled({
                          title: "Opustil si čakací zoznam",
                          description: "Na tento titul už nečakáš.",
                          book: book
                            ? { title: book.title, author: book.author }
                            : undefined,
                          meta: [
                            {
                              label: "Pozícia",
                              value: `#${entry.position}`,
                            },
                          ],
                        });
                      }}
                    >
                      Opustiť
                    </Button>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-favorites-heading"
          title="Obľúbené"
          count={favorites.length}
          accent
        >
          <div className="mb-4 space-y-3">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Zoznamy obľúbených"
            >
              {[ALL_LISTS, ...listNames].map((name) => {
                const selected = activeList === name;
                return (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveList(name)}
                    className={cn(
                      "border px-3 py-1 font-mono text-[10px] tracking-[0.14em] uppercase transition",
                      selected
                        ? "border-sage bg-sage/10 text-sage"
                        : "border-rule text-muted-foreground hover:border-sage dark:border-white/10",
                    )}
                  >
                    {name === ALL_LISTS ? "Všetky" : name}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    createList();
                  }
                }}
                maxLength={120}
                placeholder="Nový zoznam…"
                aria-label="Názov nového zoznamu"
                className="h-9 min-w-40 flex-1 border border-rule bg-transparent px-3 text-sm dark:border-white/10"
              />
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                disabled={!newListName.trim()}
                onClick={createList}
              >
                Vytvoriť zoznam
              </Button>
            </div>
            {catalog.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={pickBookId}
                  onChange={(e) => setPickBookId(e.target.value)}
                  aria-label={`Kniha do zoznamu ${targetList}`}
                  className="h-9 min-w-40 flex-1 border border-rule bg-transparent px-2 text-sm dark:border-white/10"
                >
                  <option value="">Pridať knihu do „{targetList}“…</option>
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-none"
                  disabled={!pickBookId || addFavorite.isPending}
                  onClick={() => void addToList()}
                >
                  Pridať
                </Button>
              </div>
            ) : null}
          </div>
          {favorites.length === 0 && loadFavorites.isPending ? (
            <div className="grid gap-2 sm:grid-cols-2" aria-hidden>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : favorites.length === 0 ? (
            <EmptyState
              icon={<Heart className="size-5" aria-hidden />}
              title="Zatiaľ prázdne"
              description="Pridaj si obľúbené z detailu knihy — budú tu pripravené na ďalšie čítanie."
              action={
                <Button
                  variant="outline"
                  render={<Link href="/books" prefetch="navigation" />}
                  className="rounded-none"
                >
                  Prehliadať katalóg
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              }
            />
          ) : (
            <motion.ul
              variants={!motionReady || reduceMotion ? undefined : listStagger}
              initial={!motionReady || reduceMotion ? false : "hidden"}
              animate={!motionReady || reduceMotion ? undefined : "show"}
              className="grid gap-2 sm:grid-cols-2"
              aria-label="Obľúbené knihy"
            >
              {visibleFavorites.length === 0 ? (
                <li className="text-sm text-muted-foreground sm:col-span-2">
                  Zoznam „{activeList}“ je zatiaľ prázdny.
                </li>
              ) : null}
              {visibleFavorites.map((fav) => {
                const book = titles.get(fav.bookId);
                return (
                  <motion.li key={fav.id} variants={listItem}>
                    <Link
                      href={`/books/${fav.bookId}`}
                      className="group/fav flex items-start gap-3 border border-rule px-4 py-3 transition hover:border-sage hover:bg-sage/5 dark:border-white/10"
                    >
                      <Bookmark
                        className="mt-0.5 size-4 shrink-0 text-sage transition group-hover/fav:scale-110"
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block font-display text-lg text-ink">
                          {book?.title ?? "Titul"}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {fav.listName}
                        </span>
                      </span>
                    </Link>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-history-heading"
          title="História"
          count={history.length}
          className="lg:col-span-2"
        >
          {history.length === 0 ? (
            <EmptyState
              icon={<Clock className="size-5" aria-hidden />}
              title="História je prázdna"
              description="Vrátené a zrušené výpožičky sa tu zobrazia automaticky."
            />
          ) : (
            <motion.ul
              variants={!motionReady || reduceMotion ? undefined : listStagger}
              initial={!motionReady || reduceMotion ? false : "hidden"}
              animate={!motionReady || reduceMotion ? undefined : "show"}
              className="divide-y divide-rule dark:divide-white/10"
              aria-label="História výpožičiek"
            >
              {history.slice(0, 20).map((booking) => {
                const book = titles.get(booking.bookId);
                return (
                  <motion.li
                    key={booking.id}
                    variants={listItem}
                    className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-3 text-sm first:pt-1 last:pb-1"
                  >
                    <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                      {BOOKING_STATUS_LABEL[booking.status as 0 | 1 | 2 | 3 | 4]}
                    </span>
                    <span className="text-muted-foreground" aria-hidden>
                      ·
                    </span>
                    {book ? (
                      <Link
                        href={`/books/${book.id}`}
                        className="font-display text-base text-ink underline-offset-4 hover:underline"
                      >
                        {book.title}
                      </Link>
                    ) : booking.bookTitle ? (
                      <Link
                        href={`/books/${booking.bookId}`}
                        className="font-display text-base text-ink underline-offset-4 hover:underline"
                      >
                        {booking.bookTitle}
                      </Link>
                    ) : (
                      <span className="text-ink">{booking.bookId}</span>
                    )}
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </SectionShell>

        <SectionShell
          id="library-privacy-heading"
          title="Osobné údaje"
          className="lg:col-span-2"
        >
          <p className="text-sm text-muted-foreground">
            Stiahni si výpožičky, pokuty, čakací zoznam a obľúbené. Výmaz zruší
            rezervácie a anonymizuje históriu; otvorené výpožičky treba najprv
            vrátiť.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-none"
              disabled={exportPrivacy.isPending}
              onClick={() => {
                void (async () => {
                  const accessToken = await withToken();
                  const result = await exportPrivacy.executeAsync({ accessToken });
                  if (!result?.data) {
                    setError(
                      typeof result?.serverError === "string"
                        ? result.serverError
                        : "Export zlyhal.",
                    );
                    return;
                  }
                  const blob = new Blob([JSON.stringify(result.data, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "spst-kniznica-udaje.json";
                  link.click();
                  URL.revokeObjectURL(url);
                })();
              }}
            >
              Stiahnuť moje údaje
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-none"
              disabled={erasePrivacy.isPending}
              onClick={() => {
                if (
                  !window.confirm(
                    "Naozaj vymazať knižničné údaje? Rezervácie sa zrušia a história sa anonymizuje.",
                  )
                ) {
                  return;
                }
                void (async () => {
                  const accessToken = await withToken();
                  const result = await erasePrivacy.executeAsync({ accessToken });
                  if (!result?.data) {
                    setError(
                      typeof result?.serverError === "string"
                        ? result.serverError
                        : "Výmaz zlyhal.",
                    );
                    return;
                  }
                  window.location.reload();
                })();
              }}
            >
              Vymazať knižničné údaje
            </Button>
          </div>
        </SectionShell>
      </div>
    </motion.div>
  );
}
