"use client";

import type { ReactNode } from "react";
import { createContext, useContext, useState } from "react";
import type { RouterProvider } from "ra-core";
import { reactRouterProvider } from "ra-core";
import {
  createHashRouter,
  RouterProvider as ReactRouterProvider,
  useInRouterContext,
} from "react-router-dom";
import { AdminRouterError } from "@/components/admin/AdminRouterError";

const RouterChildrenContext = createContext<ReactNode>(null);

function RouterChildren() {
  return <>{useContext(RouterChildrenContext)}</>;
}

function InternalRouter({
  children,
  basename,
}: {
  children: ReactNode;
  basename?: string;
}) {
  const [router] = useState(() =>
    createHashRouter(
      [
        {
          path: "*",
          element: <RouterChildren />,
          errorElement: <AdminRouterError />,
        },
      ],
      {
        basename,
        future: {
          v7_fetcherPersist: false,
          v7_normalizeFormMethod: false,
          v7_partialHydration: false,
          v7_relativeSplatPath: false,
          v7_skipActionErrorRevalidation: false,
        },
      },
    ),
  );

  return (
    <RouterChildrenContext.Provider value={children}>
      <ReactRouterProvider router={router} />
    </RouterChildrenContext.Provider>
  );
}

function AdminRouterWrapper({
  basename,
  children,
}: {
  basename?: string;
  children: ReactNode;
}) {
  const isInRouter = useInRouterContext();
  if (isInRouter) return <>{children}</>;
  return (
    <InternalRouter key={basename} basename={basename}>
      {children}
    </InternalRouter>
  );
}

export const adminRouterProvider: RouterProvider = {
  ...reactRouterProvider,
  RouterWrapper: AdminRouterWrapper,
};
