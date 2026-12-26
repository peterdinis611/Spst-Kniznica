import type { Decorator } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import type {
  AuthProvider,
  RaRecord,
} from "react-admin";
import {
  Admin,
  RecordContextProvider,
  Resource,
  testDataProvider,
  testI18nProvider,
} from "react-admin";
import ListIcon from "@mui/icons-material/List";
import BookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import CategoryIcon from "@mui/icons-material/Category";
import AssignmentIcon from "@mui/icons-material/Assignment";
import HistoryIcon from "@mui/icons-material/History";
import TerminalIcon from "@mui/icons-material/Terminal";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  AuthorCreate,
  AuthorEdit,
  AuthorList,
  AuthorShow,
} from "@/components/admin/resources/authors";
import {
  AuditLogList,
  AuditLogShow,
} from "@/components/admin/resources/audit-logs";
import {
  BookCreate,
  BookEdit,
  BookList,
  BookShow,
} from "@/components/admin/resources/books";
import {
  BookingCreate,
  BookingEdit,
  BookingList,
  BookingShow,
} from "@/components/admin/resources/bookings";
import {
  CategoryCreate,
  CategoryEdit,
  CategoryList,
  CategoryShow,
} from "@/components/admin/resources/categories";
import { LogList, LogShow } from "@/components/admin/resources/logs";
import { createFixtureDataProvider } from "@/.storybook/admin-data";

function stubAuthProvider(permissions: string[]): AuthProvider {
  return {
    login: () => Promise.resolve(),
    logout: () => Promise.resolve(),
    checkAuth: () => Promise.resolve(),
    checkError: () => Promise.resolve(),
    getPermissions: () => Promise.resolve(permissions),
  };
}

/** Minimal react-admin shell (QueryClient + notify + i18n). */
export function AdminStoryShell({
  children,
  permissions = ["admin"],
}: {
  children: ReactNode;
  permissions?: string[];
}) {
  return (
    <Admin
      dataProvider={testDataProvider()}
      authProvider={stubAuthProvider(permissions)}
      i18nProvider={testI18nProvider()}
      requireAuth={false}
      title="SPST správa (story)"
    >
      <Resource
        name="story"
        list={() => <>{children}</>}
        icon={ListIcon}
        options={{ label: "Story" }}
      />
    </Admin>
  );
}

export function withAdminShell(permissions: string[] = ["admin"]): Decorator {
  function AdminShellDecorator(Story: Parameters<Decorator>[0]) {
    return (
      <AdminStoryShell permissions={permissions}>
        <div className="p-6">
          <Story />
        </div>
      </AdminStoryShell>
    );
  }
  return AdminShellDecorator;
}

export function withAdminRecord(record: RaRecord): Decorator {
  function AdminRecordDecorator(Story: Parameters<Decorator>[0]) {
    return (
      <AdminStoryShell>
        <div className="p-6">
          <RecordContextProvider value={record}>
            <Story />
          </RecordContextProvider>
        </div>
      </AdminStoryShell>
    );
  }
  return AdminRecordDecorator;
}

export type AdminResourceName =
  | "books"
  | "authors"
  | "categories"
  | "bookings"
  | "logs"
  | "audit-logs";

export type AdminResourceView = "list" | "show" | "edit" | "create";

export type AdminResourceStory = {
  resource: AdminResourceName;
  view: AdminResourceView;
  id?: string;
  empty?: boolean;
  permissions?: string[];
};

function resourceHash(story: AdminResourceStory) {
  const base = `#/${story.resource}`;
  if (story.view === "list") return base;
  if (story.view === "create") return `${base}/create`;
  if (story.view === "show") return `${base}/${story.id}/show`;
  return `${base}/${story.id}`;
}

function AdminResourceApp({
  story,
}: {
  story: AdminResourceStory;
}) {
  const [dataProvider] = useState(() =>
    createFixtureDataProvider(story.empty === true),
  );

  if (typeof window !== "undefined") {
    const hash = resourceHash(story);
    if (window.location.hash !== hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}${hash}`,
      );
    }
  }

  return (
    <Admin
      dataProvider={dataProvider}
      authProvider={stubAuthProvider(story.permissions ?? ["admin"])}
      i18nProvider={testI18nProvider()}
      layout={AdminLayout}
      requireAuth={false}
      title="SPST správa (story)"
    >
      <Resource
        name="books"
        list={BookList}
        show={BookShow}
        edit={BookEdit}
        create={BookCreate}
        icon={BookIcon}
        options={{ label: "Knihy" }}
        recordRepresentation="title"
      />
      <Resource
        name="authors"
        list={AuthorList}
        show={AuthorShow}
        edit={AuthorEdit}
        create={AuthorCreate}
        icon={PersonIcon}
        options={{ label: "Autori" }}
        recordRepresentation="name"
      />
      <Resource
        name="categories"
        list={CategoryList}
        show={CategoryShow}
        edit={CategoryEdit}
        create={CategoryCreate}
        icon={CategoryIcon}
        options={{ label: "Kategórie" }}
        recordRepresentation="name"
      />
      <Resource
        name="bookings"
        list={BookingList}
        show={BookingShow}
        edit={BookingEdit}
        create={BookingCreate}
        icon={AssignmentIcon}
        options={{ label: "Rezervácie" }}
      />
      <Resource
        name="audit-logs"
        list={AuditLogList}
        show={AuditLogShow}
        icon={HistoryIcon}
        options={{ label: "Audit" }}
      />
      <Resource
        name="logs"
        list={LogList}
        show={LogShow}
        icon={TerminalIcon}
        options={{ label: "Logy" }}
      />
    </Admin>
  );
}

/** Full react-admin resource screens with seeded catalog fixtures. */
export function withAdminResource(story: AdminResourceStory): Decorator {
  function AdminResourceDecorator(Story: Parameters<Decorator>[0]) {
    return (
      <>
        <AdminResourceApp story={story} />
        <div hidden>
          <Story />
        </div>
      </>
    );
  }
  return AdminResourceDecorator;
}

/** react-admin + RHF shell for ISBN / Wikidata lookup buttons. */
export function withAdminForm(
  defaultValues: Record<string, unknown> = {},
): Decorator {
  function AdminFormDecorator(Story: Parameters<Decorator>[0]) {
    const methods = useForm({ defaultValues });
    return (
      <AdminStoryShell>
        <FormProvider {...methods}>
          <div className="p-6">
            <Story />
          </div>
        </FormProvider>
      </AdminStoryShell>
    );
  }
  return AdminFormDecorator;
}
