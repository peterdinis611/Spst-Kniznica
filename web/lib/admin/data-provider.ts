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
import type { PagedResult } from "@/lib/shared";
import { adminHttp, adminQuery } from "./http";
import { notifyAdminOpsChanged } from "./ops-events";

const RESOURCE_PATH: Record<string, string> = {
  books: "/api/books",
  authors: "/api/authors",
  categories: "/api/categories",
  bookings: "/api/bookings",
  "audit-logs": "/api/admin/audit-logs",
  logs: "/api/logs",
};

function resourcePath(resource: string): string {
  const path = RESOURCE_PATH[resource];
  if (!path) throw new Error(`Neznámy admin resource: ${resource}`);
  return path;
}

function asRecord(item: RaRecord): RaRecord {
  return { ...item, id: String(item.id) };
}

function listQuery(resource: string, params: GetListParams) {
  const { page, perPage } = params.pagination ?? { page: 1, perPage: 25 };
  const { field, order } = params.sort ?? { field: "id", order: "ASC" };
  const filter = params.filter ?? {};

  const query: Record<string, string | number | boolean | undefined> = {
    page,
    pageSize: perPage,
    sortBy: field,
    sortDir: order.toLowerCase(),
    search:
      typeof filter.q === "string"
        ? filter.q
        : typeof filter.search === "string"
          ? filter.search
          : undefined,
  };

  if (resource === "books") {
    if (filter.authorId) query.authorId = String(filter.authorId);
    if (filter.categoryId) query.categoryId = String(filter.categoryId);
    if (filter.availableOnly === true || filter.availableOnly === "true") {
      query.availableOnly = true;
    }
  }

  if (resource === "authors") {
    if (filter.nationality) query.nationality = String(filter.nationality);
    if (filter.isActive !== undefined && filter.isActive !== null && filter.isActive !== "") {
      query.isActive = filter.isActive === true || filter.isActive === "true";
    }
  }

  if (resource === "categories") {
    if (filter.isActive !== undefined && filter.isActive !== null && filter.isActive !== "") {
      query.isActive = filter.isActive === true || filter.isActive === "true";
    }
  }

  if (resource === "bookings") {
    if (filter.bookId) query.bookId = String(filter.bookId);
    if (filter.borrowerEmail) query.borrowerEmail = String(filter.borrowerEmail);
    if (
      filter.status !== undefined &&
      filter.status !== null &&
      filter.status !== ""
    ) {
      query.status = Number(filter.status);
    }
  }

  if (resource === "audit-logs") {
    if (filter.action) query.action = String(filter.action);
    if (filter.entityType) query.entityType = String(filter.entityType);
    if (filter.actorEmail) query.actorEmail = String(filter.actorEmail);
    if (filter.sourceService) query.sourceService = String(filter.sourceService);
  }

  if (resource === "logs") {
    if (filter.level) query.level = String(filter.level);
    if (filter.sourceService) query.sourceService = String(filter.sourceService);
    if (filter.traceId) query.traceId = String(filter.traceId);
  }

  return query;
}

function stripMeta(data: Record<string, unknown>) {
  const next = { ...data };
  delete next.id;
  delete next.createdAt;
  delete next.updatedAt;
  delete next.author;
  delete next.categoryName;
  delete next.copies;
  delete next.reservedAt;
  delete next.borrowedAt;
  delete next.returnedAt;
  return next;
}

async function getList(resource: string, params: GetListParams) {
  const path = resourcePath(resource);
  const result = await adminHttp<PagedResult<RaRecord>>(
    adminQuery(path, listQuery(resource, params)),
  );
  return {
    data: (result.items ?? []).map(asRecord),
    total: result.totalCount ?? 0,
  };
}

async function getOne(resource: string, params: GetOneParams) {
  const item = await adminHttp<RaRecord>(
    `${resourcePath(resource)}/${params.id}`,
  );
  return { data: asRecord(item) };
}

async function create(resource: string, params: CreateParams) {
  if (resource === "audit-logs" || resource === "logs") {
    throw new Error("Audit a aplikačné logy sa v UI nevytvárajú.");
  }
  const created = await adminHttp<RaRecord>(
    resourcePath(resource),
    { method: "POST" },
    stripMeta(params.data as Record<string, unknown>),
  );
  notifyAdminOpsChanged();
  return { data: asRecord(created) };
}

async function update(resource: string, params: UpdateParams) {
  if (resource === "audit-logs" || resource === "logs") {
    throw new Error("Audit a aplikačné logy sa v UI needitujú.");
  }
  const updated = await adminHttp<RaRecord>(
    `${resourcePath(resource)}/${params.id}`,
    { method: "PUT" },
    stripMeta(params.data as Record<string, unknown>),
  );
  notifyAdminOpsChanged();
  return { data: asRecord(updated) };
}

async function deleteOne(resource: string, params: DeleteParams) {
  if (resource === "audit-logs") {
    throw new Error("Audit logy sa tu nedajú mazať — použite retenciu.");
  }
  if (resource === "logs") {
    await adminHttp<void>(`${resourcePath(resource)}/${params.id}`, {
      method: "DELETE",
    });
    notifyAdminOpsChanged();
    return {
      data:
        (params.previousData as RaRecord) ?? ({ id: params.id } as RaRecord),
    };
  }
  await adminHttp<void>(`${resourcePath(resource)}/${params.id}`, {
    method: "DELETE",
  });
  notifyAdminOpsChanged();
  return {
    data: (params.previousData as RaRecord) ?? ({ id: params.id } as RaRecord),
  };
}

export const adminDataProvider = {
  getList,
  getOne,
  getMany: async (resource: string, params: GetManyParams) => {
    const ids = params.ids.map(String);
    if (ids.length === 0) {
      return { data: [] };
    }

    const found = new Map<string, RaRecord>();
    const chunkSize = 100;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const result = await adminHttp<PagedResult<RaRecord>>(
        adminQuery(resourcePath(resource), { ids: chunk }),
      );
      for (const item of result.items ?? []) {
        const record = asRecord(item);
        found.set(String(record.id), record);
      }
    }

    return {
      data: ids
        .map((id) => found.get(id))
        .filter((item): item is RaRecord => Boolean(item)),
    };
  },
  getManyReference: async (
    resource: string,
    params: GetManyReferenceParams,
  ) => {
    return getList(resource, {
      ...params,
      filter: {
        ...params.filter,
        [params.target]: params.id,
      },
    });
  },
  create,
  update,
  updateMany: async (resource: string, params: UpdateManyParams) => {
    const ids: Identifier[] = [];
    for (const id of params.ids) {
      await update(resource, {
        id,
        data: params.data,
        previousData: { id },
      });
      ids.push(id);
    }
    return { data: ids };
  },
  delete: deleteOne,
  deleteMany: async (resource: string, params: DeleteManyParams) => {
    if (resource === "audit-logs") {
      throw new Error("Audit logy sa tu nedajú mazať — použite retenciu.");
    }
    if (resource === "logs" && params.ids.length > 0) {
      const ids = params.ids.map(String);
      await adminHttp<{ deleted: number }>(
        `${resourcePath(resource)}/delete-batch`,
        { method: "POST" },
        { ids },
      );
      notifyAdminOpsChanged();
      return { data: params.ids };
    }
    for (const id of params.ids) {
      await deleteOne(resource, { id, previousData: { id } });
    }
    return { data: params.ids };
  },
} as DataProvider;
