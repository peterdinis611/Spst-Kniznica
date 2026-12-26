import { useLayoutEffect } from "react";
import type { Decorator } from "@storybook/nextjs-vite";

type MockBody =
  | unknown
  | ((url: URL, init?: RequestInit) => unknown | Response);

const nativeFetch = globalThis.fetch.bind(globalThis);
let activeRoutes: Record<string, MockBody> | null = null;
let installCount = 0;

function requestUrl(input: RequestInfo | URL): URL {
  if (typeof input === "string") return new URL(input, "http://127.0.0.1");
  if (input instanceof URL) return input;
  return new URL(input.url, "http://127.0.0.1");
}

function matchRoute(pathname: string, routes: Record<string, MockBody>): string | null {
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (pathname === key || pathname.endsWith(key)) return key;
  }
  return null;
}

function install(routes: Record<string, MockBody>) {
  activeRoutes = routes;
  globalThis.fetch = async (input, init) => {
    const url = requestUrl(input);
    const key = activeRoutes ? matchRoute(url.pathname, activeRoutes) : null;
    if (!key || !activeRoutes) {
      return nativeFetch(input, init);
    }
    const route = activeRoutes[key];
    const body = typeof route === "function" ? route(url, init) : route;
    if (body instanceof Response) return body;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

function uninstall() {
  installCount = Math.max(0, installCount - 1);
  if (installCount === 0) {
    activeRoutes = null;
    globalThis.fetch = nativeFetch;
  }
}

/** Serves JSON for Storybook screens that load admin APIs through `fetch`. */
export function withMockApi(routes: Record<string, MockBody>): Decorator {
  function MockApiDecorator(Story: Parameters<Decorator>[0]) {
    install(routes);
    useLayoutEffect(() => {
      installCount += 1;
      return uninstall;
    }, []);
    return <Story />;
  }
  return MockApiDecorator;
}
