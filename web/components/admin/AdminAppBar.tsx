"use client";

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

export function AdminAppBar() {
  return (
    <AppBar toolbar={<AdminToolbar />}>
      <TitlePortal />
    </AppBar>
  );
}
