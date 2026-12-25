export type ClientErrorSource = "admin" | "web";

export type ClientErrorPayload = {
  message: string;
  path?: string;
  digest?: string;
  source?: ClientErrorSource;
  name?: string;
};

const MAX_MESSAGE = 500;

function clip(value: string | undefined, max: number): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}

function stripMarkup(value: string): string {
  return value.replace(/[<>]/g, "").trim();
}

export function sanitizeClientErrorPayload(
  input: ClientErrorPayload,
): ClientErrorPayload | null {
  const message = clip(stripMarkup(input.message ?? ""), MAX_MESSAGE);
  if (!message) return null;

  const source: ClientErrorSource =
    input.source === "admin" ? "admin" : "web";

  return {
    message,
    path: clip(stripMarkup(input.path ?? ""), 240),
    digest: clip(stripMarkup(input.digest ?? ""), 80),
    source,
    name: clip(stripMarkup(input.name ?? ""), 40),
  };
}

export function clientErrorFingerprint(payload: ClientErrorPayload): string {
  return [payload.source, payload.path, payload.digest, payload.message]
    .filter(Boolean)
    .join("|");
}
