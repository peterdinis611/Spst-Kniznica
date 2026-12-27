"use client";

import type { ReactNode } from "react";
import { Layout } from "react-admin";
import { AdminAppBar } from "@/components/admin/AdminAppBar";
import { AdminError } from "@/components/admin/AdminError";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AdminOpsSync } from "@/components/admin/AdminOpsSync";
import { AdminThemeSync } from "@/components/admin/AdminThemeSync";

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell min-w-0 overflow-x-clip">
      <AdminThemeSync />
      <AdminOpsSync />
      <Layout
        menu={AdminMenu}
        appBar={AdminAppBar}
        error={AdminError}
        appBarAlwaysOn
      >
        {children}
      </Layout>
    </div>
  );
}
