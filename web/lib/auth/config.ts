import type { AuthConfig } from "./types";

export function resolveApiScope(auth: AuthConfig): string {
  return (
    process.env.NEXT_PUBLIC_AZURE_API_SCOPE?.trim() ||
    auth.apiScope ||
    (auth.clientId ? `api://${auth.clientId}/access_as_user` : "")
  );
}
