import type { CarouselBook, CatalogAuthor, CatalogBook, CatalogCategory } from "@/lib/catalog";
import type { AuthUser } from "@/lib/auth/types";
import type { BooksCatalogFilters } from "@/lib/catalog/catalog-url";
import type { AdminOverview, AdminProbe, ServiceRegistry } from "@/lib/admin/ops";
import type {
  AdminAlertOverview,
  AdminAlerts,
  ApplicationLogStats,
  BookingMonthlyReport,
  BookingReportSummary,
  CatalogOpsReport,
  ClassReport,
  CopyLabel,
  FineRow,
  InventoryReport,
  InventorySession,
  InventorySummary,
} from "@/lib/admin/staff-ops";
import type { BookExistenceLookupResult } from "@/lib/admin/book-existence";
import type { BookCopyLookupDto } from "@/lib/catalog/copy-lookup";
import type {
  DeskBooking,
  DeskDaily,
  FavoriteBook,
  LoanPolicy,
  WaitlistEntry,
} from "@/lib/bookings";
import type { BookingHistory, BookingHistoryDto } from "@/lib/bookings/history-map";
import type { DiscoverySnapshot } from "@/lib/seo/discovery-monitor";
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
      url: "http://127.0.0.1:5203/health",
      healthy: true,
      status: "Healthy",
      latencyMs: 12,
      liveStatus: "Healthy",
      readyAvailable: false,
      uptimeSeconds: 1482,
      workingSetBytes: 134823936,
    },
    {
      name: "BookingService",
      url: "http://127.0.0.1:5208/health",
      healthy: true,
      status: "Healthy",
      latencyMs: 18,
      liveStatus: "Healthy",
      readyAvailable: false,
    },
    {
      name: "GatewayService",
      url: "http://127.0.0.1:5200/health",
      healthy: false,
      degraded: true,
      status: "Degraded",
      latencyMs: 6,
      liveStatus: "Healthy",
      readyAvailable: true,
      readyStatus: "Degraded",
      readyLatencyMs: 5010,
      detail: "Pripravenosť: {\"status\":\"Degraded\"}",
    },
    {
      name: "RoleService",
      url: "http://127.0.0.1:5213/health",
      healthy: false,
      status: "Unhealthy",
      latencyMs: null,
    },
  ],
  healthyCount: 2,
  degradedCount: 1,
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
  degradedCount: 1,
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

export const sampleAdminProbe: AdminProbe = {
  generatedAt: new Date().toISOString(),
  services: sampleAdminOverview.services,
  healthyCount: sampleAdminOverview.healthyCount,
  unhealthyCount: sampleAdminOverview.unhealthyCount,
};

export const sampleServiceRegistry: ServiceRegistry = {
  generatedAt: new Date().toISOString(),
  services: [
    {
      name: "BookService",
      configKey: "Services:Book",
      baseUrl: "http://127.0.0.1:5203",
      healthUrl: "http://127.0.0.1:5203/health",
    },
    {
      name: "BookingService",
      configKey: "Services:Booking",
      baseUrl: "http://127.0.0.1:5208",
      healthUrl: "http://127.0.0.1:5208/health",
    },
    {
      name: "GatewayService",
      configKey: "Services:Gateway",
      baseUrl: "http://127.0.0.1:5200",
      healthUrl: "http://127.0.0.1:5200/health",
    },
  ],
};

export const sampleAdminAlerts: AdminAlerts = {
  generatedAt: new Date().toISOString(),
  actor: "Admin SPST",
  alertCount: 2,
  overview: sampleAlertOverview,
  notify: {
    enabled: true,
    recipients: ["ops@spst.sk"],
    lastStatus: "sent",
    lastRecipient: "ops@spst.sk",
    intervalSeconds: 300,
  },
  alerts: [
    {
      severity: "critical",
      source: "RoleService",
      code: "health.down",
      title: "RoleService neodpovedá",
      message: "Health probe vrátil Unhealthy.",
      href: "/tools/health",
      facts: [{ label: "Latencia", value: "—" }],
    },
    {
      severity: "warning",
      source: "LogService",
      code: "logs.errors",
      title: "Chyby v logoch",
      message: "Za 24 hodín pribudlo 7 chýb.",
      href: "/logs",
    },
  ],
};

export const sampleFines: FineRow[] = [
  {
    bookingId: "booking-overdue",
    bookId: "book-process",
    bookTitle: "Process",
    borrowerName: "Eva Dlžníková",
    borrowerEmail: "eva@spst.sk",
    dueDate: overdueDate,
    returnedAt: null,
    amount: 0.6,
    paid: false,
    waived: false,
    note: null,
  },
  {
    bookingId: "booking-paid",
    bookId: "book-1984",
    bookTitle: "1984",
    borrowerName: "Martin Žiak",
    borrowerEmail: "martin@spst.sk",
    dueDate: overdueDate,
    returnedAt: reservedAt,
    amount: 0.4,
    paid: true,
    waived: false,
    note: "Uhradené na pulte",
  },
];

export const sampleDeskDaily: DeskDaily = {
  generatedAt: new Date().toISOString(),
  overdueCount: 1,
  dueSoonCount: 1,
  reservedCount: 1,
  activeCount: 1,
  overdue: sampleDeskBookings.filter((item) => item.status === BOOKING_STATUS.overdue),
  dueSoon: sampleDeskBookings.filter((item) => item.status === BOOKING_STATUS.active),
  pickupReady: sampleDeskBookings.filter((item) => item.status === BOOKING_STATUS.reserved),
};

export const sampleDeskDailyDto = {
  generatedAt: sampleDeskDaily.generatedAt,
  overdueCount: sampleDeskDaily.overdueCount,
  dueSoonCount: sampleDeskDaily.dueSoonCount,
  reservedCount: sampleDeskDaily.reservedCount,
  activeCount: sampleDeskDaily.activeCount,
  overdue: sampleDeskDaily.overdue,
  dueSoon: sampleDeskDaily.dueSoon,
  pickupReady: sampleDeskDaily.pickupReady,
};

export const sampleWaitlist: WaitlistEntry[] = [
  {
    id: "wait-1",
    bookId: "book-1984",
    borrowerName: "Petra Čitateľová",
    borrowerEmail: "petra@spst.sk",
    createdAt: reservedAt,
    position: 1,
  },
  {
    id: "wait-2",
    bookId: "book-1984",
    borrowerName: "Martin Žiak",
    borrowerEmail: "martin@spst.sk",
    createdAt: reservedAt,
    position: 2,
  },
];

export const sampleBookingHistory: BookingHistory = {
  borrowerEmail: "petra@spst.sk",
  className: null,
  total: 4,
  open: 2,
  overdue: 1,
  items: sampleDeskBookings,
};

export const sampleGatewayStatus = {
  application: "GatewayService",
  routes: [
    { routeId: "books", path: "/api/books/{**catch-all}", clusterId: "book" },
    { routeId: "bookings", path: "/api/bookings/{**catch-all}", clusterId: "booking" },
  ],
  clusters: [
    {
      clusterId: "book",
      destinations: [{ key: "book-1", address: "http://127.0.0.1:5203" }],
    },
  ],
  services: {
    BookService: "http://127.0.0.1:5203",
    BookingService: "http://127.0.0.1:5208",
  },
};

export const sampleCacheStatus = {
  application: "CacheService",
  enabled: true,
  backend: "Redis",
  instanceName: "spst",
  defaultTtlSeconds: 60,
  keyCount: 18,
  pingMs: 2,
  hitRate: 0.91,
};

export const sampleCacheStats = {
  enabled: true,
  backend: "Redis",
  instanceName: "spst",
  defaultTtlSeconds: 60,
  keyCount: 18,
  keyCountTruncated: false,
  hits: 420,
  misses: 38,
  hitRate: 0.91,
  pingMs: 2,
  usedMemory: "12 MB",
  connectedClients: 4,
  prefixes: [
    { prefix: "books:", count: 9 },
    { prefix: "authors:", count: 4 },
  ],
};

export const sampleOutboxBoard = {
  pendingCount: 1,
  deadLetterCount: 1,
  processedCount: 48,
  maxAttempts: 8,
  pending: [
    {
      id: "outbox-pending",
      eventType: "booking.reserved",
      createdAt: reservedAt,
      attemptCount: 1,
      state: "pending",
    },
  ],
  deadLetter: [
    {
      id: "outbox-dead",
      eventType: "booking.overdue",
      createdAt: overdueDate,
      attemptCount: 8,
      lastError: "EmailService timeout",
      state: "dead",
    },
  ],
};

export const sampleOrderQueue = {
  pendingCount: 3,
  queue: "orders",
  jobName: "process-order",
};

export const sampleEmailStatus = {
  smtpEnabled: true,
  fromAddress: "kniznica@spst.sk",
  host: "smtp.spst.sk",
  port: 587,
  recentCount: 2,
};

export const sampleEmailMessages = [
  {
    id: "mail-1",
    toAddress: "petra@spst.sk",
    toName: "Petra Čitateľová",
    subject: "Rezervácia je pripravená",
    templateKey: "waitlist-ready",
    status: "Sent",
    createdAt: reservedAt,
    sentAt: reservedAt,
  },
  {
    id: "mail-2",
    toAddress: "eva@spst.sk",
    toName: "Eva Dlžníková",
    subject: "Pripomienka vrátenia",
    templateKey: "loan-due-reminder",
    status: "Failed",
    error: "SMTP timeout",
    createdAt: overdueDate,
  },
];

export const sampleMessagingStatus = {
  application: "MessagingService",
  kafkaEnabled: true,
  rabbitMqEnabled: true,
  kafkaBootstrap: "127.0.0.1:9092",
  rabbitHost: "127.0.0.1",
};

export const sampleQueueBoard = {
  enabled: true,
  reachable: true,
  host: "127.0.0.1",
  exchange: "spst",
  runningCount: 1,
  queueCount: 2,
  queues: [
    {
      name: "spst.email",
      role: "worker",
      state: "running",
      messages: 2,
      ready: 2,
      unacked: 0,
      consumers: 1,
      durable: true,
      expected: true,
    },
    {
      name: "spst.email.dead",
      role: "dead-letter",
      state: "idle",
      messages: 1,
      ready: 1,
      unacked: 0,
      consumers: 0,
      durable: true,
      expected: true,
    },
  ],
};

export const sampleLoanPolicy: LoanPolicy = {
  defaultLoanDays: 14,
  maxActiveLoansPerReader: 5,
  renewExtraDays: 7,
  maxRenewals: 2,
  freezeNewLoans: false,
  schoolYearEndUtc: "2027-06-30T00:00:00.000Z",
  reminderDaysBeforeDue: 3,
  skipNonSchoolDays: true,
  finePerDay: 0.2,
  maxFine: 10,
  blockLoansWhenFinesUnpaid: true,
  pickupDays: 3,
  openingHours: "Po–Pi 8:00–15:30",
};

export const sampleInventorySession: InventorySession = {
  id: "inv-1",
  startedAt: reservedAt,
  closedAt: null,
  startedBy: "Ján Knižník",
  notes: "Regál A",
  scanCount: 12,
  matchedCount: 11,
  unknownCount: 1,
};

export const sampleInventoryReport: InventoryReport = {
  session: sampleInventorySession,
  expectedCount: 40,
  matchedCount: 11,
  missing: [
    {
      copyId: "copy-missing",
      bookId: "book-1984",
      inventoryNumber: "INV-1984-02",
      barcode: "858000198402",
      status: "Available",
      shelfLocation: "A2",
    },
  ],
  damagedOrLost: [],
  unknownScans: [
    {
      id: "scan-unknown",
      copyId: null,
      code: "UNKNOWN-9",
      result: "unknown",
      scannedAt: reservedAt,
    },
  ],
};

export const sampleInventorySummary: InventorySummary = {
  sessions: 4,
  openSessions: 1,
  lastMissing: 3,
  damagedOrLost: 1,
  recent: [sampleInventorySession],
};

export const sampleBookingReportSummary: BookingReportSummary = {
  from: overdueDate,
  to: dueSoon,
  total: 48,
  reserved: 6,
  active: 18,
  overdue: 3,
  returned: 19,
  cancelled: 2,
  topBooks: [
    { bookId: "book-1984", title: "1984", count: 9 },
    { bookId: "book-prince", title: "Malý princ", count: 7 },
  ],
};

export const sampleBookingMonthlyReport: BookingMonthlyReport = {
  year: new Date().getFullYear(),
  months: [
    { month: 1, loans: 12, returns: 10, overdueOpened: 1 },
    { month: 2, loans: 18, returns: 16, overdueOpened: 2 },
    { month: 3, loans: 9, returns: 11, overdueOpened: 0 },
  ],
};

export const sampleCatalogOpsReport: CatalogOpsReport = {
  duplicateGroupCount: 1,
  textbookCount: 2,
  textbookCopies: 36,
  duplicates: [
    {
      title: "1984",
      author: "George Orwell",
      count: 2,
      books: [
        { id: "book-1984", isbn: "9780451524935", totalCopies: 3, isTextbook: false },
        { id: "book-1984-b", isbn: "9780451524935", totalCopies: 1, isTextbook: false },
      ],
    },
  ],
  textbooks: [
    {
      id: "book-math",
      title: "Matematika 3",
      author: "SPST",
      isbn: null,
      totalCopies: 24,
      availableCopies: 18,
      shelfLocation: "U1",
    },
  ],
};

export const sampleLogStats: ApplicationLogStats = {
  total: 1280,
  last24Hours: 96,
  errorsLast24Hours: 7,
};

export const sampleRelationSummary = {
  categoryCount: 18,
  authorCount: 240,
  bookCount: 1820,
  linkedBookCount: 1760,
  unlinkedBookCount: 60,
};

export const sampleAuthSettings = {
  enabled: true,
  tenantId: "tenant-spst",
  clientId: "client-spst",
  audience: "api://spst-kniznica",
  apiScope: "access_as_user",
  authority: "https://login.microsoftonline.com/tenant-spst",
  grantStaffInDevelopment: true,
  redirectUriHint: "http://localhost:3000/login",
  loginNotice: "Prihlásenie je len pre školské účty SPŠT.",
  updatedAt: reservedAt,
  hasOverrides: true,
};

export const sampleWhoAmI = {
  id: staffUser.id,
  name: staffUser.name,
  email: staffUser.email,
  roles: staffUser.roles,
  isStaff: true,
  isAdmin: false,
};

export const sampleDiscoverySnapshot: DiscoverySnapshot = {
  generatedAt: new Date().toISOString(),
  processStartedAt: reservedAt,
  totals: {
    "llms.txt": 14,
    "llms-full.txt": 3,
    "overview.md": 2,
    "sitemap.xml": 9,
    "robots.txt": 6,
    "book.md": 21,
    "author.md": 4,
    "category.md": 2,
  },
  totalHits: 61,
  recent: [
    {
      at: reservedAt,
      kind: "llms.txt",
      path: "/llms.txt",
      status: 200,
      userAgent: "Mozilla/5.0",
      referer: null,
    },
    {
      at: dueSoon,
      kind: "book.md",
      path: "/books/book-1984.md",
      status: 200,
      userAgent: "GPTBot",
      referer: null,
    },
  ],
};

export const sampleCopyLabels: CopyLabel[] = [
  {
    copyId: "copy-1",
    bookId: "book-1984",
    title: "1984",
    author: "George Orwell",
    inventoryNumber: "INV-1984-01",
    barcode: "858000198401",
    shelfLocation: "A1",
  },
  {
    copyId: "copy-2",
    bookId: "book-process",
    title: "Process",
    author: "Franz Kafka",
    inventoryNumber: "INV-PROC-01",
    barcode: null,
    shelfLocation: "B3",
  },
];

export const sampleClassHistoryDto: BookingHistoryDto = {
  borrowerEmail: null,
  className: "3.A",
  total: 3,
  open: 2,
  overdue: 1,
  items: sampleDeskBookings.map((item) => ({
    id: item.id,
    bookId: item.bookId,
    bookCopyId: item.bookCopyId,
    bookTitle: item.bookTitle,
    bookAuthor: item.bookAuthor,
    borrowerName: item.borrowerName,
    borrowerEmail: item.borrowerEmail,
    status: item.status,
    reservedAt: item.reservedAt,
    dueDate: item.dueDate,
    notes: item.notes,
    renewalCount: item.renewalCount,
  })),
};

export const sampleClassReport: ClassReport = {
  className: "3.A",
  students: 2,
  open: 2,
  overdue: 1,
  rows: [
    {
      email: "petra@spst.sk",
      name: "Petra Čitateľová",
      open: 1,
      overdue: 0,
      items: [],
    },
    {
      email: "eva@spst.sk",
      name: "Eva Dlžníková",
      open: 1,
      overdue: 1,
      items: [],
    },
  ],
};

export const sampleCopyLookup: BookCopyLookupDto = {
  copyId: "copy-1",
  bookId: "book-1984",
  inventoryNumber: "INV-1984-01",
  barcode: "858000198401",
  status: "Available",
  bookTitle: "1984",
  bookAuthor: "George Orwell",
};

export const sampleBookingPage = {
  items: sampleDeskBookings
    .filter((item) => item.bookId === "book-1984")
    .map((item) => ({
      id: item.id,
      bookId: item.bookId,
      bookCopyId: item.bookCopyId,
      bookTitle: item.bookTitle,
      bookAuthor: item.bookAuthor,
      borrowerName: item.borrowerName,
      borrowerEmail: item.borrowerEmail,
      status: item.status,
      reservedAt: item.reservedAt,
      dueDate: item.dueDate,
      notes: item.notes,
      renewalCount: item.renewalCount,
    })),
};

export const sampleBookExistence: BookExistenceLookupResult = {
  query: "1984",
  isbn: "9780451524935",
  catalogExists: true,
  catalogTotal: 1,
  catalogMatches: [
    {
      id: "book-1984",
      title: "1984",
      author: "George Orwell",
      isbn: "9780451524935",
      publishedYear: 1949,
      totalCopies: 3,
      availableCopies: 2,
    },
  ],
  onlineExists: true,
  onlineUnavailable: false,
  onlineMatches: [
    {
      isbn: "9780451524935",
      title: "Nineteen Eighty-Four",
      authors: "George Orwell",
      publisher: "Secker & Warburg",
      publishedYear: 1949,
      source: "Open Library",
    },
  ],
  onlineLinks: [
    {
      label: "Open Library",
      url: "https://openlibrary.org/isbn/9780451524935",
    },
  ],
};
