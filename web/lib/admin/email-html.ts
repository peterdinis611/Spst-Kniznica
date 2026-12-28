import DOMPurify from "isomorphic-dompurify";

export const INK = "#0e1a24";
export const SAGE = "#5f7d5b";
export const PAPER = "#f7f3ea";
export const RULE = "#d9d0c2";
export const RUST = "#8c3a2f";
export const GOLD = "#8a6a32";

export const SWATCHES = [INK, SAGE, RUST, GOLD, PAPER, "#ffffff"] as const;

const TOKEN_HREF = /^\{\{(CatalogUrl|MyLibraryUrl)\}\}$/;
const EMAIL_TOKEN_ATTR = /^\{\{[A-Za-z][A-Za-z0-9]{0,40}\}\}$/;

/** Same deny-list as SpstKniznica.Common.Text.HtmlSafety — quick pre-check before purify. */
const DANGEROUS_HTML =
  /<script\b|<\/script\b|javascript:|data\s*:|vbscript:|<iframe\b|<object\b|<embed\b|<svg\b|<math\b|<link\b|<meta\b|<base\b|<form\b|<input\b|<button\b|<textarea\b|<select\b|<style\b|<\/style\b|\bon\w+\s*=|expression\s*\(/i;

const ALLOWED_TAGS = [
  "p",
  "br",
  "a",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "span",
  "div",
  "ul",
  "ol",
  "li",
] as const;

const ALLOWED_ATTR = [
  "href",
  "style",
  "class",
  "align",
  "target",
  "rel",
  "data-email-button",
] as const;

const MAX_EMAIL_HTML_CHARS = 100_000;

export const STARTER_HTML =
  '<p>kniha „{{BookTitle}}“ ťa čaká.</p><p data-email-button="true" style="margin:16px 0"><a data-email-button="true" href="{{CatalogUrl}}" style="display:inline-block;padding:10px 18px;background-color:#5f7d5b;color:#f7f3ea;text-decoration:none;font-weight:700">Otvoriť katalóg</a></p>';

let hooksReady = false;

function ensurePurifyHooks() {
  if (hooksReady) return;
  hooksReady = true;
  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (
      data.attrName === "href" &&
      typeof data.attrValue === "string" &&
      EMAIL_TOKEN_ATTR.test(data.attrValue)
    ) {
      data.forceKeepAttr = true;
    }
  });
}

export function emailHref(raw: string): string | null {
  const value = raw.trim();
  if (TOKEN_HREF.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

export function hexColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback;
}

/**
 * Sanitize email HTML with DOMPurify. Keeps `{{Token}}` hrefs and
 * `data-email-button` used by the TipTap email button node.
 */
export function sanitizeEmailHtml(html: string): string {
  if (!html) return "";
  const sample =
    html.length <= MAX_EMAIL_HTML_CHARS ? html : html.slice(0, MAX_EMAIL_HTML_CHARS);
  ensurePurifyHooks();
  return DOMPurify.sanitize(sample, {
    ALLOWED_TAGS: [...ALLOWED_TAGS],
    ALLOWED_ATTR: [...ALLOWED_ATTR],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  });
}

/** True when the fragment has no obvious active content (deny-list + purify). */
export function isSafeEmailHtml(html: string): boolean {
  if (!html.trim()) return true;
  const sample =
    html.length <= MAX_EMAIL_HTML_CHARS ? html : html.slice(0, MAX_EMAIL_HTML_CHARS);
  if (html.length > MAX_EMAIL_HTML_CHARS) return false;
  if (DANGEROUS_HTML.test(sample)) return false;
  const cleaned = sanitizeEmailHtml(sample);
  return !DANGEROUS_HTML.test(cleaned);
}

export function paintLetter(html: string, tokens: Record<string, string>): string {
  return html.replace(/\{\{([A-Za-z][A-Za-z0-9]{0,40})\}\}/g, (full, name: string) => {
    const value = tokens[name];
    return value === undefined ? full : value;
  });
}

/** Sanitize then substitute sample/runtime tokens for preview or send. */
export function paintSafeLetter(
  html: string,
  tokens: Record<string, string>,
): string {
  return paintLetter(sanitizeEmailHtml(html), tokens);
}

const PREVIEW_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src 'none'; script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

export function buildEmailPreviewDocument(bodyHtml: string): string {
  const safe = sanitizeEmailHtml(bodyHtml);
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}"></head><body style="margin:0;background:${PAPER};color:${INK};font-family:Georgia,'Iowan Old Style',serif;font-size:15px;line-height:1.5">${safe}</body></html>`;
}
