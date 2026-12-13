export const INK = "#0e1a24";
export const SAGE = "#5f7d5b";
export const PAPER = "#f7f3ea";
export const RULE = "#d9d0c2";
export const RUST = "#8c3a2f";
export const GOLD = "#8a6a32";

export const SWATCHES = [INK, SAGE, RUST, GOLD, PAPER, "#ffffff"] as const;

const TOKEN_HREF = /^\{\{(CatalogUrl|MyLibraryUrl)\}\}$/;

const DANGEROUS_HTML =
  /<script\b|<\/script\b|javascript:|data\s*:|vbscript:|<iframe\b|<object\b|<embed\b|<svg\b|<math\b|<link\b|<meta\b|<base\b|<form\b|<input\b|<button\b|<textarea\b|<select\b|<style\b|<\/style\b|\bon\w+\s*=|expression\s*\(/i;

export const STARTER_HTML =
  '<p>kniha „{{BookTitle}}“ ťa čaká.</p><p data-email-button="true" style="margin:16px 0"><a data-email-button="true" href="{{CatalogUrl}}" style="display:inline-block;padding:10px 18px;background-color:#5f7d5b;color:#f7f3ea;text-decoration:none;font-weight:700">Otvoriť katalóg</a></p>';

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

/** Same deny-list as SpstKniznica.Common.Text.HtmlSafety.IsSafeHtmlFragment. */
export function isSafeEmailHtml(html: string): boolean {
  return !DANGEROUS_HTML.test(html);
}

export function paintLetter(html: string, tokens: Record<string, string>): string {
  return html.replace(/\{\{([A-Za-z][A-Za-z0-9]{0,40})\}\}/g, (full, name: string) => {
    const value = tokens[name];
    return value === undefined ? full : value;
  });
}
