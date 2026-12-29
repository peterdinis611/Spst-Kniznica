"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AccountInfo,
  IPublicClientApplication,
} from "@azure/msal-browser";
import { fetchAuthConfig, fetchAuthMe } from "@/lib/auth/client";
import { resolveApiScope } from "@/lib/auth/config";
import { hasMsalBrowserState } from "@/lib/auth/msal-need";
import { formatAuthError } from "@/lib/auth/errors";
import { resolveUserDisplayName } from "@/lib/auth/display-name";
import { syncBrowserSession } from "@/lib/auth/session-client";
import {
  DEV_SESSION_PLACEHOLDER,
  UNAUTHORIZED_EVENT,
} from "@/lib/auth/session-constants";
import type { AuthConfig, AuthUser } from "@/lib/auth/types";
import { toast } from "@/lib/toast";
import {
  isDevAuthSignedOut,
  setDevAuthSignedOut,
} from "@/lib/auth/dev-session";
import { consumeToastFlash, queueToastFlash } from "@/lib/toast-flash";

type AuthContextValue = {
  ready: boolean;
  entraEnabled: boolean;
  config: AuthConfig | null;
  user: AuthUser | null;
  account: AccountInfo | null;
  error: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function loadMsalRuntime() {
  return import("@/lib/auth/msal-runtime");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [instance, setInstance] = useState<IPublicClientApplication | null>(
    null,
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const instanceRef = useRef<IPublicClientApplication | null>(null);
  const configRef = useRef<AuthConfig | null>(null);

  const entraEnabled = Boolean(config?.enabled);

  const ensureMsal = useCallback(async (auth: AuthConfig) => {
    if (instanceRef.current) return instanceRef.current;
    const runtime = await loadMsalRuntime();
    const msal = await runtime.getMsalInstance(auth);
    try {
      const redirect = await msal.handleRedirectPromise();
      if (redirect?.account) {
        msal.setActiveAccount(redirect.account);
      }
      if (redirect?.accessToken) {
        await syncBrowserSession(redirect.accessToken);
      }
    } catch (redirectErr) {
      setError(
        formatAuthError(
          redirectErr instanceof Error
            ? redirectErr.message
            : String(redirectErr),
        ),
      );
    }
    if (!msal.getActiveAccount()) {
      const first = msal.getAllAccounts()[0];
      if (first) msal.setActiveAccount(first);
    }
    instanceRef.current = msal;
    setInstance(msal);
    return msal;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const auth = configRef.current;
      if (!auth) return;
      if (!auth.enabled) {
        if (isDevAuthSignedOut()) {
          setUser(null);
          setAccount(null);
          await syncBrowserSession(null);
          setError(null);
          return;
        }
        // Seal the HttpOnly cookie before /me — BFF no longer forwards browser Bearer.
        await syncBrowserSession(DEV_SESSION_PLACEHOLDER);
        const me = await fetchAuthMe(null);
        setUser(me);
        setError(null);
        return;
      }

      const msal = instanceRef.current;
      if (!msal) {
        const me = await fetchAuthMe(null);
        setUser(me.isAuthenticated ? me : null);
        setAccount(null);
        setError(null);
        if (me.isAuthenticated) {
          void ensureMsal(auth);
        }
        return;
      }

      const active =
        msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
      setAccount(active);
      if (!active) {
        const me = await fetchAuthMe(null);
        if (me.isAuthenticated) {
          setUser(me);
          setError(null);
          return;
        }
        setUser(null);
        await syncBrowserSession(null);
        return;
      }

      const scope = resolveApiScope(auth);
      const result = await msal.acquireTokenSilent({
        account: active,
        scopes: scope ? [scope] : ["User.Read"],
      });
      await syncBrowserSession(result.accessToken);
      const me = await fetchAuthMe(result.accessToken);
      setUser({
        ...me,
        name: resolveUserDisplayName(me, active),
      });
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "InteractionRequiredAuthError") {
        setUser(null);
        await syncBrowserSession(null);
        return;
      }
      setError(
        formatAuthError(
          err instanceof Error ? err.message : "Obnova prihlásenia zlyhala",
        ),
      );
    }
  }, [ensureMsal]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const authConfig = await fetchAuthConfig();
        if (cancelled) return;
        configRef.current = authConfig;
        setConfig(authConfig);

        if (authConfig.enabled && hasMsalBrowserState()) {
          await ensureMsal(authConfig);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            formatAuthError(
              err instanceof Error ? err.message : "Spustenie prihlásenia zlyhalo",
            ),
          );
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ensureMsal]);

  useEffect(() => {
    if (!ready || !config) return;
    void refreshUser();
  }, [ready, config, instance, refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setAccount(null);
      void syncBrowserSession(null);
      // Full-page /401 is opened by api/client — avoid competing MSAL logoutRedirect.
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const getAccessToken = useCallback(async () => {
    const auth = configRef.current;
    if (!auth?.enabled) return null;
    const msal = instanceRef.current ?? (await ensureMsal(auth));
    const active =
      msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
    if (!active) return null;
    const scope = resolveApiScope(auth);
    try {
      const result = await msal.acquireTokenSilent({
        account: active,
        scopes: scope ? [scope] : ["User.Read"],
      });
      await syncBrowserSession(result.accessToken);
      return result.accessToken;
    } catch {
      return null;
    }
  }, [ensureMsal]);

  const login = useCallback(async () => {
    setError(null);
    const auth = configRef.current;
    if (!auth) return;

    if (!auth.enabled) {
      setDevAuthSignedOut(false);
      await refreshUser();
      return;
    }

    const msal = await ensureMsal(auth);
    const scope = resolveApiScope(auth);
    await msal.loginRedirect({
      scopes: scope ? [scope] : ["openid", "profile", "User.Read"],
    });
  }, [ensureMsal, refreshUser]);

  const logout = useCallback(async () => {
    queueToastFlash({
      kind: "info",
      title: "Odhlásený",
      description: "Prihlásenie bolo ukončené.",
      iconName: "cancel",
    });

    await syncBrowserSession(null);
    const auth = configRef.current;
    const msal = instanceRef.current;
    if (!auth?.enabled || !msal) {
      setDevAuthSignedOut(true);
      setUser(null);
      setAccount(null);
      const flash = consumeToastFlash();
      if (flash) {
        // Wait for login panel paint so Sileo enter transition can run.
        window.setTimeout(() => {
          toast.info({
            title: flash.title,
            description: flash.description,
            iconName: "cancel",
          });
        }, 120);
      }
      return;
    }
    const active = msal.getActiveAccount();
    await msal.logoutRedirect({
      account: active ?? undefined,
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      entraEnabled,
      config,
      user,
      account,
      error,
      login,
      logout,
      getAccessToken,
      refreshUser,
    }),
    [
      ready,
      entraEnabled,
      config,
      user,
      account,
      error,
      login,
      logout,
      getAccessToken,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

const noopAsync = async () => {};
const noopToken = async () => null;

/** Storybook / tests — inject a fixed auth context without MSAL. */
export function MockAuthProvider({
  value,
  children,
}: {
  value: Partial<AuthContextValue>;
  children: ReactNode;
}) {
  const merged = useMemo<AuthContextValue>(
    () => ({
      ready: true,
      entraEnabled: false,
      config: null,
      user: null,
      account: null,
      error: null,
      login: noopAsync,
      logout: noopAsync,
      getAccessToken: noopToken,
      refreshUser: noopAsync,
      ...value,
    }),
    [value],
  );

  return (
    <AuthContext.Provider value={merged}>{children}</AuthContext.Provider>
  );
}
