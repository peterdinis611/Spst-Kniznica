import type { DeskBooking } from "./map-booking";
import { mapBooking } from "./map-booking";
import type { BookingDto } from "./types";

export type BookingHistoryDto = {
  borrowerEmail?: string | null;
  className?: string | null;
  total: number;
  open: number;
  overdue: number;
  items: BookingDto[];
};

export type BookingHistory = {
  borrowerEmail: string | null;
  className: string | null;
  total: number;
  open: number;
  overdue: number;
  items: DeskBooking[];
};

export function mapBookingHistory(raw: BookingHistoryDto): BookingHistory {
  return {
    borrowerEmail: raw.borrowerEmail?.trim() || null,
    className: raw.className?.trim() || null,
    total: raw.total,
    open: raw.open,
    overdue: raw.overdue,
    items: (raw.items ?? []).map(mapBooking),
  };
}
