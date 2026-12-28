type CatalogActionResult<T> = {
  data?: T;
  serverError?: string;
  validationErrors?: unknown;
};

/** Throw so catalog `error.tsx` can render when the BFF/gateway is down. */
export function requireCatalogActionData<T>(
  result: CatalogActionResult<T> | undefined,
  fallbackMessage: string,
): T {
  if (result?.data != null) {
    return result.data;
  }

  const serverError =
    typeof result?.serverError === "string" ? result.serverError.trim() : "";
  throw new Error(serverError || fallbackMessage);
}
