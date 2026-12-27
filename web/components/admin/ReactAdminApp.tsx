"use client";

import type { ReactNode } from "react";
import { Admin, CustomRoutes, Resource } from "react-admin";
import { Route } from "react-router-dom";
import BookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import CategoryIcon from "@mui/icons-material/Category";
import AssignmentIcon from "@mui/icons-material/Assignment";
import HistoryIcon from "@mui/icons-material/History";
import TerminalIcon from "@mui/icons-material/Terminal";
import { adminAuthProvider } from "@/lib/admin/auth-provider";
import { adminDataProvider } from "@/lib/admin/data-provider";
import { adminI18nProvider } from "@/lib/admin/i18n";
import { hasAdminRole } from "@/lib/admin/roles";
import { resolveAdminThemes } from "@/lib/admin/theme";
import { adminRouterProvider } from "@/lib/admin/router-provider";
import { useFestiveAppearance } from "@/components/theme/festive-appearance";
import { AdminError } from "@/components/admin/AdminError";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminLoginPage } from "@/components/admin/AdminLoginPage";
import { AdminRaDashboard } from "@/components/admin/Dashboard";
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
import { LogList, LogShow } from "@/components/admin/resources/logs";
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
import {
  LazyAccountPage,
  LazyAlertsToolsPage,
  LazyAnalyticsToolsPage,
  LazyAppearanceToolsPage,
  LazyAuthSettingsPage,
  LazyBarcodeToolsPage,
  LazyBookExistenceLookupPage,
  LazyBookImportPage,
  LazyCacheToolsPage,
  LazyClassHistoryToolsPage,
  LazyDataExportPage,
  LazyDeskToolsPage,
  LazyEmailsToolsPage,
  LazyFinesToolsPage,
  LazyGatewayToolsPage,
  LazyHealthToolsPage,
  LazyInventoryToolsPage,
  LazyLabelsToolsPage,
  LazyLifecycleToolsPage,
  LazyLinksToolsPage,
  LazyLoanPolicyPage,
  LazyMessagingToolsPage,
  LazyOrdersToolsPage,
  LazyOutboxToolsPage,
  LazyRelationsPage,
  LazyReportsToolsPage,
  LazyRetentionToolsPage,
  LazyRolesToolsPage,
  LazyTicketsToolsPage,
  LazySeoDiscoveryPage,
  LazyServicesRegistryPage,
  LazyTool,
  LazyWaitlistToolsPage,
} from "@/components/admin/lazy-tools";

function tool(element: ReactNode) {
  return <LazyTool>{element}</LazyTool>;
}

export default function ReactAdminApp() {
  const { christmasThemeEnabled } = useFestiveAppearance();
  const themes = resolveAdminThemes(christmasThemeEnabled);
  return (
    <Admin
      dataProvider={adminDataProvider}
      authProvider={adminAuthProvider}
      i18nProvider={adminI18nProvider}
      dashboard={AdminRaDashboard}
      theme={themes.light}
      darkTheme={themes.dark}
      defaultTheme="light"
      layout={AdminLayout}
      loginPage={AdminLoginPage}
      error={AdminError}
      routerProvider={adminRouterProvider}
      requireAuth
      title="SPST správa"
    >
      {(permissions) => (
        <>
          <Resource
            name="books"
            list={BookList}
            show={BookShow}
            edit={BookEdit}
            create={BookCreate}
            icon={BookIcon}
            recordRepresentation="title"
          />
          <Resource
            name="authors"
            list={AuthorList}
            show={AuthorShow}
            edit={AuthorEdit}
            create={AuthorCreate}
            icon={PersonIcon}
            recordRepresentation="name"
          />
          <Resource
            name="categories"
            list={CategoryList}
            show={CategoryShow}
            edit={CategoryEdit}
            create={CategoryCreate}
            icon={CategoryIcon}
            recordRepresentation="name"
          />
          <Resource
            name="bookings"
            list={BookingList}
            show={BookingShow}
            edit={BookingEdit}
            create={BookingCreate}
            icon={AssignmentIcon}
          />
          {hasAdminRole(permissions) ? (
            <>
              <Resource
                name="audit-logs"
                list={AuditLogList}
                show={AuditLogShow}
                icon={HistoryIcon}
                options={{ label: "Záznamy auditu" }}
              />
              <Resource
                name="logs"
                list={LogList}
                show={LogShow}
                icon={TerminalIcon}
                options={{ label: "Aplikačné logy" }}
              />
            </>
          ) : null}
          <CustomRoutes>
            <Route
              path="/tools/import"
              element={tool(<LazyBookImportPage />)}
            />
            <Route
              path="/tools/export"
              element={tool(<LazyDataExportPage />)}
            />
            <Route path="/tools/desk" element={tool(<LazyDeskToolsPage />)} />
            <Route
              path="/tools/barcode"
              element={tool(<LazyBarcodeToolsPage />)}
            />
            <Route
              path="/tools/lookup"
              element={tool(<LazyBookExistenceLookupPage />)}
            />
            <Route
              path="/tools/inventory"
              element={tool(<LazyInventoryToolsPage />)}
            />
            <Route
              path="/tools/reports"
              element={tool(<LazyReportsToolsPage />)}
            />
            <Route
              path="/tools/class-history"
              element={tool(<LazyClassHistoryToolsPage />)}
            />
            <Route
              path="/tools/fines"
              element={tool(<LazyFinesToolsPage />)}
            />
            <Route
              path="/tools/labels"
              element={tool(<LazyLabelsToolsPage />)}
            />
            <Route
              path="/tools/alerts"
              element={tool(<LazyAlertsToolsPage />)}
            />
            <Route
              path="/tools/tickets"
              element={tool(<LazyTicketsToolsPage />)}
            />
            <Route
              path="/tools/analytics"
              element={tool(<LazyAnalyticsToolsPage />)}
            />
            <Route
              path="/tools/gateway"
              element={tool(<LazyGatewayToolsPage />)}
            />
            <Route
              path="/tools/health"
              element={tool(<LazyHealthToolsPage />)}
            />
            <Route
              path="/tools/seo"
              element={tool(<LazySeoDiscoveryPage />)}
            />
            <Route
              path="/tools/services"
              element={tool(<LazyServicesRegistryPage />)}
            />
            {hasAdminRole(permissions) ? (
              <Route
                path="/tools/cache"
                element={tool(<LazyCacheToolsPage />)}
              />
            ) : null}
            {hasAdminRole(permissions) ? (
              <Route
                path="/tools/messaging"
                element={tool(<LazyMessagingToolsPage />)}
              />
            ) : null}
            {hasAdminRole(permissions) ? (
              <Route
                path="/tools/roles"
                element={tool(<LazyRolesToolsPage />)}
              />
            ) : null}
            {hasAdminRole(permissions) ? (
              <Route
                path="/tools/retention"
                element={tool(<LazyRetentionToolsPage />)}
              />
            ) : null}
            <Route
              path="/tools/relations"
              element={tool(<LazyRelationsPage />)}
            />
            <Route
              path="/tools/orders"
              element={tool(<LazyOrdersToolsPage />)}
            />
            <Route
              path="/tools/emails"
              element={tool(<LazyEmailsToolsPage />)}
            />
            <Route
              path="/tools/lifecycle"
              element={tool(<LazyLifecycleToolsPage />)}
            />
            <Route
              path="/tools/outbox"
              element={tool(<LazyOutboxToolsPage />)}
            />
            <Route path="/tools/links" element={tool(<LazyLinksToolsPage />)} />
            <Route path="/tools/account" element={tool(<LazyAccountPage />)} />
            {hasAdminRole(permissions) ? (
              <Route
                path="/tools/appearance"
                element={tool(<LazyAppearanceToolsPage />)}
              />
            ) : null}
            <Route
              path="/tools/auth-settings"
              element={tool(<LazyAuthSettingsPage />)}
            />
            <Route
              path="/tools/waitlist"
              element={tool(<LazyWaitlistToolsPage />)}
            />
            <Route
              path="/tools/loan-policy"
              element={tool(<LazyLoanPolicyPage />)}
            />
          </CustomRoutes>
        </>
      )}
    </Admin>
  );
}
