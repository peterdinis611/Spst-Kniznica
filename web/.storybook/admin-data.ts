import type {
  CreateParams,
  DataProvider,
  DeleteManyParams,
  DeleteParams,
  GetListParams,
  GetManyParams,
  GetManyReferenceParams,
  GetOneParams,
  Identifier,
  RaRecord,
  UpdateManyParams,
  UpdateParams,
} from "react-admin";
import {
  sampleAuthors,
  sampleBooks,
  sampleCategories,
  sampleDeskBookings,
} from "@/.storybook/fixtures";

const stamped = "2026-09-01T08:00:00.000Z";

export const sampleAdminAuthors: RaRecord[] = [
  ...sampleAuthors.map((author) => ({
    id: author.id,
    name: author.name,
    nationality: author.nationality ?? null,
    birthYear: author.birthYear ?? null,
    biography: author.bio ?? null,
    profileUrl: author.profileUrl ?? null,
    wikidataId: author.wikidataId ?? null,
    viafId: author.viafId ?? null,
    isActive: author.isActive ?? true,
    createdAt: stamped,
    updatedAt: stamped,
  })),
  {
    id: "author-saint",
    name: "Antoine de Saint-Exupéry",
    nationality: "FR",
    birthYear: 1900,
    biography: "Francúzsky letec a spisovateľ.",
    profileUrl: "https://en.wikipedia.org/wiki/Antoine_de_Saint-Exup%C3%A9ry",
    wikidataId: "Q2533",
    viafId: "14769012",
    isActive: true,
    createdAt: stamped,
    updatedAt: stamped,
  },
];

export const sampleAdminCategories: RaRecord[] = sampleCategories.map(
  (category) => ({
    id: category.id,
    name: category.name,
    description: category.description ?? null,
    color: category.accent,
    isActive: category.isActive ?? true,
    createdAt: stamped,
    updatedAt: stamped,
  }),
);

const copiesByBook: Record<string, RaRecord[]> = {
  "book-1984": [
    {
      id: "copy-available",
      inventoryNumber: "INV-1984-01",
      barcode: "858000198401",
      status: 0,
      shelfLocation: "SF-ORW",
    },
    {
      id: "copy-borrowed",
      inventoryNumber: "INV-1984-02",
      barcode: "858000198402",
      status: 1,
      shelfLocation: "SF-ORW",
    },
    {
      id: "copy-lost",
      inventoryNumber: "INV-1984-03",
      barcode: null,
      status: 3,
      shelfLocation: "SF-ORW",
    },
  ],
  "book-prince": [
    {
      id: "copy-prince-1",
      inventoryNumber: "INV-PRINC-01",
      barcode: "858000000101",
      status: 1,
      shelfLocation: "BEL-EXU",
    },
    {
      id: "copy-prince-2",
      inventoryNumber: "INV-PRINC-02",
      barcode: "858000000102",
      status: 0,
      shelfLocation: "BEL-EXU",
    },
  ],
  "book-process": [
    {
      id: "copy-process-1",
      inventoryNumber: "INV-PROC-01",
      barcode: "858000000201",
      status: 1,
      shelfLocation: "KLA-KAF",
    },
    {
      id: "copy-process-2",
      inventoryNumber: "INV-PROC-02",
      barcode: null,
      status: 4,
      shelfLocation: "KLA-KAF",
    },
  ],
};

const bookMeta: Record<
  string,
  { authorId: string; categoryId: string; shelfLocation: string }
> = {
  "book-1984": {
    authorId: "author-orwell",
    categoryId: "cat-scifi",
    shelfLocation: "SF-ORW",
  },
  "book-prince": {
    authorId: "author-saint",
    categoryId: "cat-fiction",
    shelfLocation: "BEL-EXU",
  },
  "book-process": {
    authorId: "author-kafka",
    categoryId: "cat-classic",
    shelfLocation: "KLA-KAF",
  },
};

export const sampleAdminBooks: RaRecord[] = sampleBooks.map((book) => {
  const meta = bookMeta[book.id] ?? {
    authorId: book.authorId ?? "author-orwell",
    categoryId: book.categoryId ?? "cat-scifi",
    shelfLocation: book.shelfLocation ?? "—",
  };
  return {
    id: book.id,
    title: book.title,
    subtitle: book.subtitle ?? null,
    author: book.author,
    authorId: meta.authorId,
    categoryName: book.categoryName,
    categoryId: meta.categoryId,
    publisher: book.publisher ?? null,
    isbn: book.isbn ?? null,
    publishedYear: book.year ?? null,
    language: book.language ?? "sk",
    pageCount: book.pageCount ?? null,
    format: 0,
    coverUrl: null,
    shelfLocation: meta.shelfLocation,
    isTextbook: false,
    availableCopies: book.availableCopies,
    totalCopies: book.totalCopies,
    description: book.description ?? null,
    copies: copiesByBook[book.id] ?? [],
    createdAt: stamped,
    updatedAt: stamped,
  };
});

export const sampleAdminBookings: RaRecord[] = [
  ...sampleDeskBookings.map((booking) => ({
    id: booking.id,
    bookId: booking.bookId,
    bookCopyId: booking.bookCopyId,
    borrowerName: booking.borrowerName,
    borrowerEmail: booking.borrowerEmail,
    status: booking.status,
    dueDate: booking.dueDate,
    notes: booking.notes,
    reservedAt: booking.reservedAt,
    borrowedAt:
      booking.status === 1 || booking.status === 4 ? booking.reservedAt : null,
    returnedAt: null,
    renewalCount: booking.renewalCount,
    createdAt: booking.reservedAt,
    updatedAt: booking.reservedAt,
  })),
  {
    id: "booking-returned",
    bookId: "book-1984",
    bookCopyId: "copy-available",
    borrowerName: "Ján Knižník",
    borrowerEmail: "jan@spst.sk",
    status: 2,
    dueDate: "2026-08-20T12:00:00.000Z",
    notes: null,
    reservedAt: "2026-08-01T09:00:00.000Z",
    borrowedAt: "2026-08-02T10:00:00.000Z",
    returnedAt: "2026-08-18T11:00:00.000Z",
    renewalCount: 0,
    createdAt: "2026-08-01T09:00:00.000Z",
    updatedAt: "2026-08-18T11:00:00.000Z",
  },
];

export const sampleAdminLogs: RaRecord[] = [
  {
    id: "log-info",
    occurredAt: "2026-12-26T08:12:00.000Z",
    level: "Information",
    sourceService: "BookService",
    category: "Catalog",
    message: "Import katalógu dokončený.",
    traceId: "trace-import-01",
    exception: null,
    propertiesJson: '{"imported":3}',
  },
  {
    id: "log-warn",
    occurredAt: "2026-12-26T08:40:00.000Z",
    level: "Warning",
    sourceService: "BookingService",
    category: "Desk",
    message: "Výpožička po termíne ostáva otvorená.",
    traceId: "trace-overdue-02",
    exception: null,
    propertiesJson: '{"bookingId":"booking-overdue"}',
  },
  {
    id: "log-error",
    occurredAt: "2026-12-26T09:05:00.000Z",
    level: "Error",
    sourceService: "RoleService",
    category: "Health",
    message: "RoleService neodpovedá na probe.",
    traceId: "trace-health-03",
    exception: "Timeout after 2000ms",
    propertiesJson: '{"service":"RoleService"}',
  },
];

export const sampleAdminAuditLogs: RaRecord[] = [
  {
    id: "audit-book-update",
    occurredAt: "2026-12-26T07:55:00.000Z",
    action: "book.update",
    entityType: "Book",
    entityId: "book-1984",
    actorName: "Admin SPST",
    actorEmail: "admin@spst.sk",
    actorIdHash: "hash-admin",
    roles: "Admin",
    sourceService: "BookService",
    detailsJson: '{"title":"1984","shelfLocation":"SF-ORW"}',
  },
  {
    id: "audit-checkout",
    occurredAt: "2026-12-26T08:20:00.000Z",
    action: "booking.checkout",
    entityType: "Booking",
    entityId: "booking-active",
    actorName: "Ján Knižník",
    actorEmail: "jan@spst.sk",
    actorIdHash: "hash-staff",
    roles: "Librarian",
    sourceService: "BookingService",
    detailsJson: '{"bookId":"book-prince"}',
  },
  {
    id: "audit-email",
    occurredAt: "2026-12-26T08:41:00.000Z",
    action: "email.send",
    entityType: "EmailMessage",
    entityId: "mail-1",
    actorName: "Admin SPST",
    actorEmail: "admin@spst.sk",
    actorIdHash: "hash-admin",
    roles: "Admin",
    sourceService: "EmailService",
    detailsJson: '{"template":"loan-due-reminder"}',
  },
];

type Store = Record<string, RaRecord[]>;

function seedStore(empty: boolean): Store {
  if (empty) {
    return {
      books: [],
      authors: [],
      categories: [],
      bookings: [],
      logs: [],
      "audit-logs": [],
    };
  }
  return {
    books: structuredClone(sampleAdminBooks),
    authors: structuredClone(sampleAdminAuthors),
    categories: structuredClone(sampleAdminCategories),
    bookings: structuredClone(sampleAdminBookings),
    logs: structuredClone(sampleAdminLogs),
    "audit-logs": structuredClone(sampleAdminAuditLogs),
  };
}

function recordsOf(store: Store, resource: string): RaRecord[] {
  return store[resource] ?? [];
}

function matchesFilter(record: RaRecord, filter: Record<string, unknown>) {
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "q" || key === "search") {
      const haystack = JSON.stringify(record).toLowerCase();
      if (!haystack.includes(String(value).toLowerCase())) return false;
      continue;
    }
    if (key === "availableOnly") {
      if (value === true || value === "true") {
        if (Number(record.availableCopies ?? 0) <= 0) return false;
      }
      continue;
    }
    const current = record[key];
    if (typeof value === "boolean") {
      if (Boolean(current) !== value) return false;
      continue;
    }
    if (String(current) !== String(value)) return false;
  }
  return true;
}

function compareValues(a: unknown, b: unknown) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""), "sk");
}

function listRecords(store: Store, resource: string, params: GetListParams) {
  const filter = (params.filter ?? {}) as Record<string, unknown>;
  const field = params.sort?.field ?? "id";
  const order = params.sort?.order === "DESC" ? -1 : 1;
  const page = params.pagination?.page ?? 1;
  const perPage = params.pagination?.perPage ?? 25;
  const filtered = recordsOf(store, resource)
    .filter((record) => matchesFilter(record, filter))
    .sort((left, right) => compareValues(left[field], right[field]) * order);
  const start = (page - 1) * perPage;
  return {
    data: filtered.slice(start, start + perPage),
    total: filtered.length,
  };
}

function requireRecord(store: Store, resource: string, id: Identifier) {
  const record = recordsOf(store, resource).find(
    (item) => String(item.id) === String(id),
  );
  if (!record) {
    throw new Error(`Záznam ${resource}/${String(id)} v Storybooku chýba.`);
  }
  return record;
}

/** In-memory react-admin provider seeded with catalog fixtures. */
export function createFixtureDataProvider(empty = false): DataProvider {
  const store = seedStore(empty);

  return {
    getList: (resource: string, params: GetListParams) =>
      Promise.resolve(listRecords(store, resource, params)),
    getOne: (resource: string, params: GetOneParams) =>
      Promise.resolve({ data: requireRecord(store, resource, params.id) }),
    getMany: (resource: string, params: GetManyParams) =>
      Promise.resolve({
        data: params.ids.map((id) => requireRecord(store, resource, id)),
      }),
    getManyReference: (resource: string, params: GetManyReferenceParams) =>
      Promise.resolve(
        listRecords(store, resource, {
          ...params,
          filter: {
            ...params.filter,
            [params.target]: params.id,
          },
        }),
      ),
    create: (resource: string, params: CreateParams) => {
      const created = {
        ...(params.data as RaRecord),
        id: `${resource}-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store[resource] = [...recordsOf(store, resource), created];
      return Promise.resolve({ data: created });
    },
    update: (resource: string, params: UpdateParams) => {
      const current = requireRecord(store, resource, params.id);
      const updated = {
        ...current,
        ...(params.data as RaRecord),
        id: current.id,
        updatedAt: new Date().toISOString(),
      };
      store[resource] = recordsOf(store, resource).map((item) =>
        String(item.id) === String(params.id) ? updated : item,
      );
      return Promise.resolve({ data: updated });
    },
    updateMany: (resource: string, params: UpdateManyParams) => {
      for (const id of params.ids) {
        requireRecord(store, resource, id);
      }
      return Promise.resolve({ data: params.ids });
    },
    delete: (resource: string, params: DeleteParams) => {
      const previous =
        (params.previousData as RaRecord | undefined) ??
        requireRecord(store, resource, params.id);
      store[resource] = recordsOf(store, resource).filter(
        (item) => String(item.id) !== String(params.id),
      );
      return Promise.resolve({ data: previous });
    },
    deleteMany: (resource: string, params: DeleteManyParams) => {
      store[resource] = recordsOf(store, resource).filter(
        (item) => !params.ids.map(String).includes(String(item.id)),
      );
      return Promise.resolve({ data: params.ids });
    },
  } as DataProvider;
}
