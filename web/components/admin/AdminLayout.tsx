"use client";

import type { ReactNode } from "react";
import { Layout } from "react-admin";
import { AdminAppBar } from "@/components/admin/AdminAppBar";
import { AdminError } from "@/components/admin/AdminError";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AdminOpsSync } from "@/components/admin/AdminOpsSync";
import { AdminThemeSync } from "@/components/admin/AdminThemeSync";
import { ADMIN_WORKSPACE_ID } from "@/lib/a11y/ids";

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell min-w-0 overflow-x-clip">
      <a href={`#${ADMIN_WORKSPACE_ID}`} className="skip-to-content">
        Preskočiť menu správy
      </a>
      <AdminThemeSync />
      <AdminOpsSync />
      <Layout
        menu={AdminMenu}
        appBar={AdminAppBar}
        error={AdminError}
        appBarAlwaysOn
      >
        <div id={ADMIN_WORKSPACE_ID} tabIndex={-1} className="outline-none">
          {children}
        </div>
      </Layout>
    </div>
  );
}
