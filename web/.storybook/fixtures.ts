import type { CarouselBook, CatalogAuthor, CatalogBook, CatalogCategory } from "@/lib/catalog";
import type { AuthUser } from "@/lib/auth/types";
import type { BooksCatalogFilters } from "@/lib/catalog/catalog-url";
import type { AdminOverview } from "@/lib/admin/ops";
import type { AdminAlertOverview } from "@/lib/admin/staff-ops";
import type { DeskBooking, FavoriteBook } from "@/lib/bookings";
import type { ReaderCalendar } from "@/lib/bookings/calendar";
import { BOOKING_STATUS } from "@/lib/bookings/status";

export const guestUser: AuthUser | null = null;

export const readerUser: AuthUser = {
  id: "user-reader",
  name: "Petra Čitateľová",
  email: "petra@spst.sk",
  roles: ["Student"],
  isAuthenticated: true,
  isStaff: false,
  isAdmin: false,
};

export const teacherUser: AuthUser = {
  id: "user-teacher",
  name: "Mgr. Anna Triedna",
  email: "anna.triedna@spst.sk",
  roles: ["Teacher"],
  isAuthenticated: true,
  isStaff: false,
  isAdmin: false,
};

export const staffUser: AuthUser = {
  id: "user-staff",
  name: "Ján Knižník",
  email: "jan@spst.sk",
  roles: ["Librarian"],
  isAuthenticated: true,
  isStaff: true,
  isAdmin: false,
};

export const adminUser: AuthUser = {
  id: "user-admin",
  name: "Admin SPST",
  email: "admin@spst.sk",
  roles: ["Admin"],
  isAuthenticated: true,
  isStaff: true,
  isAdmin: true,
};

export const emptyCatalogFilters: BooksCatalogFilters = {};

export const sampleCatalogFilters: BooksCatalogFilters = {
  q: "orwell",
  categories: ["cat-scifi"],
  authors: ["author-orwell"],
  available: true,
  language: "sk",
};

export const sampleCarouselBooks: CarouselBook[] = [
  {
    id: "c1",
    title: "1984",
    author: "George Orwell",
    accent: "#4d7356",
    secondary: "#d8e8d4",
    motif: "forest",
  },
  {
    id: "c2",
    title: "Malý princ",
    author: "Antoine de Saint-Exupéry",
    accent: "#c97d4a",
    secondary: "#efe8dc",
    motif: "yellow",
  },
  {
    id: "c3",
    title: "Process",
    author: "Franz Kafka",
    accent: "#152433",
    secondary: "#d9d0c2",
    motif: "silhouette",
  },
  {
    id: "c4",
    title: "Psychológia peňazí",
    author: "Morgan Housel",
    accent: "#8FA888",
    secondary: "#E8F0E6",
    motif: "abstract",
  },
  {
    id: "c5",
    title: "Ako funguje inovácia",
    author: "Matt Ridley",
    accent: "#1F4E8C",
    secondary: "#D8E8F0",
    motif: "glass",
  },
];

export const sampleBook: CatalogBook = {
  id: "book-1984",
  title: "1984",
  subtitle: "Román",
  author: "George Orwell",
  authorId: "author-orwell",
  categoryName: "Sci-fi",
  categoryId: "cat-scifi",
  publisher: "Secker & Warburg",
  year: 1949,
  isbn: "9780451524935",
  language: "sk",
  pageCount: 328,
  formatLabel: "mäkká väzba",
  shelfLocation: "SF-ORW",
  accent: "#4d7356",
  secondary: "#d8e8d4",
  motif: "forest",
  availableCopies: 3,
  totalCopies: 5,
  description:
    "Dystopický román o totalitnej kontrole a jazyku ako nástroji moci.",
};

export const sampleBooks: CatalogBook[] = [
  sampleBook,
  {
    ...sampleBook,
    id: "book-prince",
    title: "Malý princ",
    author: "Antoine de Saint-Exupéry",
    categoryName: "Beletria",
    accent: "#c97d4a",
    secondary: "#efe8dc",
    motif: "yellow",
    availableCopies: 1,
    totalCopies: 4,
  },
  {
    ...sampleBook,
    id: "book-process",
    title: "Process",
    author: "Franz Kafka",
    categoryName: "Klasika",
    accent: "#152433",
    secondary: "#d9d0c2",
    motif: "silhouette",
    availableCopies: 0,
    totalCopies: 2,
  },
];

export const sampleCategories: CatalogCategory[] = [
  {
    id: "cat-scifi",
    name: "Sci-fi",
    description: "Budúcnosť, technika a spoločnosť.",
    accent: "#4d7356",
    secondary: "#d8e8d4",
    motif: "forest",
    isActive: true,
    bookCount: 42,
  },
  {
    id: "cat-fiction",
    name: "Beletria",
    description: "Próza a príbehy.",
    accent: "#c97d4a",
    secondary: "#efe8dc",
    motif: "yellow",
    isActive: true,
    bookCount: 128,
  },
  {
    id: "cat-classic",
    name: "Klasika",
    description: "Overené diela.",
    accent: "#152433",
    secondary: "#d9d0c2",
    motif: "silhouette",
    isActive: true,
    bookCount: 67,
  },
];

export const sampleAuthors: CatalogAuthor[] = [
  {
    id: "author-orwell",
    name: "George Orwell",
    bio: "Anglický spisovateľ a esejista.",
    nationality: "GB",
    birthYear: 1903,
    profileUrl: "https://en.wikipedia.org/wiki/George_Orwell",
    wikidataId: "Q3335",
    viafId: "95151646",
    isActive: true,
    accent: "#4d7356",
    bookCount: 8,
  },
  {
    id: "author-kafka",
    name: "Franz Kafka",
    bio: "Pražský nemecky píšuci autor.",
    nationality: "CZ",
    birthYear: 1883,
    isActive: true,
    accent: "#152433",
    bookCount: 5,
  },
];

const dueSoon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
const overdueDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
const reservedAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

export const sampleDeskBookings: DeskBooking[] = [
  {
    id: "booking-reserved",
    bookId: "book-1984",
    bookCopyId: null,
    bookTitle: "1984",
    bookAuthor: "George Orwell",
    borrowerName: "Petra Čitateľová",
    borrowerEmail: "petra@spst.sk",
    status: BOOKING_STATUS.reserved,
    dueDate: dueSoon,
    notes: null,
    reservedAt,
    renewalCount: 0,
  },
  {
    id: "booking-active",
    bookId: "book-prince",
    bookCopyId: "copy-1",
    bookTitle: "Malý princ",
    bookAuthor: "Antoine de Saint-Exupéry",
    borrowerName: "Martin Žiak",
    borrowerEmail: "martin@spst.sk",
    status: BOOKING_STATUS.active,
    dueDate: dueSoon,
    notes: null,
    reservedAt,
    renewalCount: 0,
  },
  {
    id: "booking-overdue",
    bookId: "book-process",
    bookCopyId: "copy-2",
    bookTitle: "Process",
    bookAuthor: "Franz Kafka",
    borrowerName: "Eva Dlžníková",
    borrowerEmail: "eva@spst.sk",
    status: BOOKING_STATUS.overdue,
    dueDate: overdueDate,
    notes: "Upomienka odoslaná",
    reservedAt,
    renewalCount: 1,
  },
];

/** react-admin record fixtures for BookingQuickActions. */
export const adminBookingReserved = {
  id: "booking-reserved",
  status: BOOKING_STATUS.reserved,
  bookId: "book-1984",
  borrowerName: "Petra Čitateľová",
};

export const adminBookingActive = {
  id: "booking-active",
  status: BOOKING_STATUS.active,
  bookId: "book-prince",
  borrowerName: "Martin Žiak",
};

export const adminBookingOverdue = {
  id: "booking-overdue",
  status: BOOKING_STATUS.overdue,
  bookId: "book-process",
  borrowerName: "Eva Dlžníková",
};

export const adminBookCopyAvailable = {
  id: "copy-available",
  status: 0,
  inventoryNumber: "INV-1984-01",
};

export const adminBookCopyLost = {
  id: "copy-lost",
  status: 3,
  inventoryNumber: "INV-1984-02",
};

export const adminBookCopyMaintenance = {
  id: "copy-maintenance",
  status: 4,
  inventoryNumber: "INV-1984-03",
};

export const adminBookCopyBorrowed = {
  id: "copy-borrowed",
  status: 1,
  inventoryNumber: "INV-1984-04",
};

export const adminBookCopyDamaged = {
  id: "copy-damaged",
  status: 5,
  inventoryNumber: "INV-1984-05",
};

export const adminBookCopyInventory = {
  id: "copy-inventory",
  status: 6,
  inventoryNumber: "INV-1984-06",
};

export const sampleFavorites: FavoriteBook[] = [
  {
    id: "fav-1",
    bookId: "book-1984",
    listName: "Obľúbené",
    createdAt: reservedAt,
  },
  {
    id: "fav-2",
    bookId: "book-prince",
    listName: "Slovenčina",
    createdAt: reservedAt,
  },
  {
    id: "fav-3",
    bookId: "book-process",
    listName: "Slovenčina",
    createdAt: reservedAt,
  },
];

export const sampleRoleAssignments = [
  {
    objectId: "oid-teacher-anna",
    displayName: "Mgr. Anna Triedna",
    email: "anna.triedna@spst.sk",
    className: "3.A",
    roles: ["Teacher"],
    updatedAtUtc: reservedAt,
  },
  {
    objectId: "oid-reader-petra",
    displayName: "Petra Čitateľová",
    email: "petra@spst.sk",
    className: "3.A",
    roles: ["Reader"],
    updatedAtUtc: reservedAt,
  },
  {
    objectId: "oid-librarian-jan",
    displayName: "Ján Knižník",
    email: "jan@spst.sk",
    className: null as string | null,
    roles: ["Librarian", "Reader"],
    updatedAtUtc: reservedAt,
  },
];

export const sampleAdminOverview: AdminOverview = {
  generatedAt: new Date().toISOString(),
  actor: "Admin SPST",
  roles: ["Admin"],
  catalog: {
    books: 1240,
    authors: 380,
    categories: 42,
    availableBooks: 910,
    partial: false,
  },
  bookings: {
    total: 286,
    reserved: 18,
    active: 142,
    overdue: 11,
    returned: 108,
    cancelled: 7,
    partial: false,
  },
  services: [
    {
      name: "BookService",
      url: "http://127.0.0.1:5203",
      healthy: true,
      status: "Healthy",
      latencyMs: 12,
    },
    {
      name: "BookingService",
      url: "http://127.0.0.1:5208",
      healthy: true,
      status: "Healthy",
      latencyMs: 18,
    },
    {
      name: "RoleService",
      url: "http://127.0.0.1:5213",
      healthy: false,
      status: "Unhealthy",
      latencyMs: null,
    },
  ],
  healthyCount: 2,
  unhealthyCount: 1,
  attention: [
    {
      id: "booking-overdue",
      bookId: "book-process",
      bookTitle: "Process",
      section: "overdue",
      borrowerName: "Eva Dlžníková",
      borrowerEmail: "eva@spst.sk",
      status: BOOKING_STATUS.overdue,
      dueDate: overdueDate,
    },
  ],
  schoolYear: {
    schoolYear: "2025/2026",
    from: "2025-09-01T00:00:00Z",
    totalLoans: 412,
    overdueRate: 0.084,
    topTitles: [
      { title: "1984", count: 48 },
      { title: "Malý princ", count: 36 },
      { title: "Process", count: 22 },
      { title: "Psychológia peňazí", count: 18 },
      { title: "Ako funguje inovácia", count: 14 },
    ],
    loansByCategory: [
      { category: "Beletria", count: 140 },
      { category: "Sci-fi", count: 92 },
      { category: "Klasika", count: 71 },
      { category: "Odborná", count: 58 },
      { category: "Iné", count: 51 },
    ],
    partial: false,
  },
};

/** Same overview with partial school-year sample flag. */
export const sampleAdminOverviewPartial: AdminOverview = {
  ...sampleAdminOverview,
  schoolYear: sampleAdminOverview.schoolYear
    ? { ...sampleAdminOverview.schoolYear, partial: true }
    : undefined,
  catalog: { ...sampleAdminOverview.catalog, partial: true },
};

export const adminBookStockOk = {
  id: "book-1984",
  availableCopies: 3,
  totalCopies: 5,
};

export const adminBookStockLow = {
  id: "book-prince",
  availableCopies: 1,
  totalCopies: 4,
};

export const adminBookStockEmpty = {
  id: "book-process",
  availableCopies: 0,
  totalCopies: 2,
};

function isoAtNoon(offsetDays: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString();
}

const pickupSoon = isoAtNoon(1);
const dueInTwoDays = isoAtNoon(2);
const dueToday = isoAtNoon(0);
const overdueThreeDays = isoAtNoon(-3);

export const sampleReaderCalendar: ReaderCalendar = {
  openCount: 3,
  borrowedCount: 2,
  reservedCount: 1,
  overdueCount: 1,
  items: [
    {
      id: "cal-reserved",
      bookId: "book-1984",
      bookTitle: "1984",
      bookAuthor: "George Orwell",
      status: BOOKING_STATUS.reserved,
      dueDate: dueInTwoDays,
      reservedAt: isoAtNoon(-1),
      borrowedAt: null,
      pickupBy: pickupSoon,
      renewalCount: 0,
      canRenew: false,
    },
    {
      id: "cal-active",
      bookId: "book-prince",
      bookTitle: "Malý princ",
      bookAuthor: "Antoine de Saint-Exupéry",
      status: BOOKING_STATUS.active,
      dueDate: dueToday,
      reservedAt: isoAtNoon(-10),
      borrowedAt: isoAtNoon(-8),
      pickupBy: null,
      renewalCount: 0,
      canRenew: true,
    },
    {
      id: "cal-overdue",
      bookId: "book-process",
      bookTitle: "Process",
      bookAuthor: "Franz Kafka",
      status: BOOKING_STATUS.overdue,
      dueDate: overdueThreeDays,
      reservedAt: isoAtNoon(-20),
      borrowedAt: isoAtNoon(-18),
      pickupBy: null,
      renewalCount: 1,
      canRenew: false,
    },
  ],
};

export const emptyReaderCalendar: ReaderCalendar = {
  openCount: 0,
  borrowedCount: 0,
  reservedCount: 0,
  overdueCount: 0,
  items: [],
};

function hourAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export const sampleAlertOverview: AdminAlertOverview = {
  healthyCount: 8,
  unhealthyCount: 1,
  emailsAvailable: true,
  smtpEnabled: true,
  emailHost: "smtp.spst.sk",
  emailPort: 587,
  emailRecentCount: 24,
  failedEmailCount: 1,
  logsAvailable: true,
  logTotal: 1820,
  logLast24Hours: 96,
  errorsLast24Hours: 7,
  logErrorWarningThreshold: 5,
  logErrorCriticalThreshold: 20,
  diskName: "/",
  diskFreeRatio: 0.42,
  diskFreeBytes: 42_000_000_000,
  diskTotalBytes: 100_000_000_000,
  minFreeDiskRatio: 0.15,
  criticalFreeDiskRatio: 0.08,
  errorsByHour: Array.from({ length: 12 }, (_, index) => ({
    label: `${String(index * 2).padStart(2, "0")}:00`,
    at: hourAgo(24 - index * 2),
    count: index === 4 || index === 9 ? 3 : index % 3 === 0 ? 1 : 0,
  })),
  errorsBySource: [
    { label: "BookService", count: 4 },
    { label: "Gateway", count: 2 },
    { label: "EmailService", count: 1 },
  ],
};

export const sampleAlertOverviewDiskCritical: AdminAlertOverview = {
  ...sampleAlertOverview,
  diskFreeRatio: 0.05,
  diskFreeBytes: 5_000_000_000,
  errorsLast24Hours: 28,
};

export const sampleAlertOverviewNoDisk: AdminAlertOverview = {
  ...sampleAlertOverview,
  diskName: null,
  diskFreeRatio: null,
  diskFreeBytes: null,
  diskTotalBytes: null,
  errorsByHour: [],
  errorsBySource: [],
};
