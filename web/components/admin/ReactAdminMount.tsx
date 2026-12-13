"use client";

import dynamic from "next/dynamic";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";

const ReactAdminApp = dynamic(() => import("./ReactAdminApp"), {
  ssr: false,
  loading: () => <AdminSkeleton variant="shell" />,
});

export function ReactAdminMount() {
  return (
    <div className="min-h-screen [&_.RaLayout-root]:min-h-screen">
      <ReactAdminApp />
    </div>
  );
}
