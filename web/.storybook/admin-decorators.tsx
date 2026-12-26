import type { Decorator } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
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
