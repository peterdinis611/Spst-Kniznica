"use client";

import type { AppBarProps } from "react-admin";
import {
  AppBar,
  LoadingIndicator,
  TitlePortal,
  ToggleThemeButton,
} from "react-admin";
import { AdminTourTrigger } from "@/components/admin/AdminTourTrigger";

function AdminToolbar() {
  return (
    <>
      <AdminTourTrigger />
      <span data-tour="admin-theme" className="inline-flex">
        <ToggleThemeButton />
      </span>
      <LoadingIndicator />
    </>
  );
}

export function AdminAppBar(props: AppBarProps) {
  return (
    <AppBar {...props} toolbar={<AdminToolbar />}>
      <TitlePortal />
    </AppBar>
  );
}
