import type { BookingStatusCode } from "./status";

export type ReaderCalendarItem = {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  status: BookingStatusCode;
  dueDate: string;
  reservedAt: string;
  borrowedAt: string | null;
  pickupBy: string | null;
  renewalCount: number;
  canRenew: boolean;
};

export type ReaderCalendar = {
  openCount: number;
  borrowedCount: number;
  reservedCount: number;
  overdueCount: number;
  items: ReaderCalendarItem[];
};

export const WEEKDAY_LABELS_SK = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"] as const;

export function localDateKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfMonth(year: number, monthIndex: number): Date {
  return new Date(year, monthIndex, 1);
}

/** Monday-first month cells, including leading/trailing days from neighbour months. */
export function monthGrid(year: number, monthIndex: number): Date[] {
  const first = startOfMonth(year, monthIndex);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, monthIndex, 1 - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const cell = new Date(start);
    cell.setDate(start.getDate() + index);
    return cell;
  });
}

export function groupLoansByDueDay(
  items: ReaderCalendarItem[],
): Map<string, ReaderCalendarItem[]> {
  const groups = new Map<string, ReaderCalendarItem[]>();
  for (const item of items) {
    const key = localDateKey(
      item.status === 0 && item.pickupBy ? item.pickupBy : item.dueDate,
    );
    if (!key) continue;
    const bucket = groups.get(key);
    if (bucket) bucket.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function monthTitleSk(year: number, monthIndex: number): string {
  const raw = new Intl.DateTimeFormat("sk-SK", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
