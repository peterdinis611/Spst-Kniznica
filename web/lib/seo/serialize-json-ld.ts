const SCHEMA_ORG_CONTEXT = "https://schema.org";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function omitContext(node: Record<string, unknown>): Record<string, unknown> {
  const { "@context": _context, ...rest } = node;
  return rest;
}

/**
 * Safari's JSON-LD parser expects a root object with `@context`.
 * A top-level array throws `undefined is not an object (evaluating 'r["@context"].toLowerCase')`.
 * Multiple nodes are emitted as `{ "@context", "@graph" }`.
 */
export function toSafariSafeJsonLd(value: unknown): unknown {
  if (!Array.isArray(value)) {
    return value;
  }

  return {
    "@context": SCHEMA_ORG_CONTEXT,
    "@graph": value.filter(isRecord).map(omitContext),
  };
}

/**
 * Serialize JSON-LD for embedding via dangerouslySetInnerHTML.
 * JSON.stringify does not escape `<` / `>` / `&`, so a value like
 * `</script><script>…` can break out of the script element.
 * Unicode escapes are valid JSON and parse identically for crawlers.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(toSafariSafeJsonLd(value))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
