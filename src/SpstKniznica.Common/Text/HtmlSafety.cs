using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using Ganss.Xss;

namespace SpstKniznica.Common.Text;

/// <summary>
/// Input guards against stored XSS (JSON-LD / HTML email / URL sinks).
/// React text nodes already escape markup; these rules keep untrusted data out of script/URL contexts.
/// </summary>
public static partial class HtmlSafety
{
    static HtmlSafety()
    {
        RegexMatchDefaults.ApplyDefaultMatchTimeout();
    }

    private static readonly Lazy<HtmlSanitizer> EmailSanitizer = new(CreateEmailSanitizer);

    internal const int MaxEmailHtmlChars = 100_000;

    private static readonly HashSet<string> EmailTokenNames = new(StringComparer.Ordinal)
    {
        "BorrowerName",
        "BookTitle",
        "DueDate",
        "BorrowedAt",
        "ReturnedAt",
        "CatalogUrl",
        "MyLibraryUrl",
    };

    /// <summary>
    /// True when the value has no angle brackets or exotic control characters.
    /// Library fields are plain text — HTML/markup does not belong in titles, bios, notes, etc.
    /// </summary>
    public static bool IsPlainText(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return true;
        }

        foreach (var c in value)
        {
            if (c is '<' or '>' or '\0')
            {
                return false;
            }

            // Allow tab / LF / CR; reject other C0 controls.
            if (c < 0x20 && c is not ('\t' or '\n' or '\r'))
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>
    /// Decode entities, strip markup, and drop control / bidi characters.
    /// Stored ticket fields stay plain text so HTML sinks cannot execute scripts.
    /// </summary>
    public static string? ToPlainText(string? value, int max, bool allowNewlines = false)
    {
        if (string.IsNullOrWhiteSpace(value) || max <= 0)
        {
            return null;
        }

        try
        {
            return ToPlainTextCore(value, max, allowNewlines);
        }
        catch (RegexMatchTimeoutException)
        {
            return null;
        }
    }

    private static string? ToPlainTextCore(string value, int max, bool allowNewlines)
    {
        // Bound regex work before HtmlDecode / strip. Slack keeps a truncated
        // prefix long enough to fill `max` after markup is removed.
        var decoded = ClipForScan(value, max);
        for (var i = 0; i < 3; i++)
        {
            var next = WebUtility.HtmlDecode(decoded);
            if (string.Equals(next, decoded, StringComparison.Ordinal))
            {
                break;
            }

            decoded = next;
        }

        var withoutScripts = ScriptOrStyleRegex().Replace(decoded, string.Empty);
        var withoutTags = HtmlTagRegex().Replace(withoutScripts, string.Empty);
        var buffer = new StringBuilder(withoutTags.Length);
        foreach (var c in withoutTags)
        {
            if (c is '<' or '>' or '\0')
            {
                continue;
            }

            if (IsBidiOrFormat(c))
            {
                continue;
            }

            if (c is '\r')
            {
                continue;
            }

            if (c is '\n' or '\t')
            {
                buffer.Append(allowNewlines ? c : ' ');
                continue;
            }

            if (c < 0x20)
            {
                continue;
            }

            buffer.Append(c);
        }

        var cleaned = allowNewlines
            ? CollapseBlankLines(buffer.ToString()).Trim()
            : CollapseSpaces(buffer.ToString()).Trim();
        if (cleaned.Length == 0)
        {
            return null;
        }

        return cleaned.Length <= max ? cleaned : cleaned[..max];
    }

    /// <summary>
    /// Same-origin relative path only. Blocks <c>javascript:</c>, protocol-relative,
    /// and backslash tricks if a path is later used as a link.
    /// </summary>
    public static string? SafeRelativePath(string? value, int max = 240)
    {
        var path = ToPlainText(value, max, allowNewlines: false);
        if (string.IsNullOrWhiteSpace(path) || path[0] != '/')
        {
            return null;
        }

        if (path.StartsWith("//", StringComparison.Ordinal) ||
            path.Contains('\\', StringComparison.Ordinal) ||
            path.Contains(':', StringComparison.Ordinal))
        {
            return null;
        }

        foreach (var c in path)
        {
            if (char.IsAsciiLetterOrDigit(c) || c is '/' or '-' or '_' or '.' or '?' or '=' or '&' or '%' or '#')
            {
                continue;
            }

            return null;
        }

        return path;
    }

    /// <summary>
    /// Hosts allowed for stored book covers. Keep in sync with web CSP img-src and cover resolver.
    /// Open Library image URLs redirect to Internet Archive; those hosts are CSP-only.
    /// </summary>
    private static readonly HashSet<string> CoverHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "covers.openlibrary.org",
        "openlibrary.org",
        "upload.wikimedia.org",
    };

    /// <summary>
    /// Absolute http(s) URLs only — blocks javascript:, data:, and relative injection into img/href sinks.
    /// Null/blank is allowed (optional fields).
    /// </summary>
    public static bool IsSafeHttpUrl(string? value, bool allowHttp = true)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return true;
        }

        if (!Uri.TryCreate(value.Trim(), UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (uri.Scheme.Equals(Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return allowHttp &&
               uri.Scheme.Equals(Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Cover images: HTTPS only, pinned hosts. Null/blank is allowed (optional field).
    /// </summary>
    public static bool IsSafeCoverUrl(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return true;
        }

        if (!IsSafeHttpUrl(value, allowHttp: false))
        {
            return false;
        }

        if (!Uri.TryCreate(value.Trim(), UriKind.Absolute, out var uri))
        {
            return false;
        }

        var host = uri.IdnHost;
        if (CoverHosts.Contains(host))
        {
            return true;
        }

        return host.EndsWith(".openlibrary.org", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Returns a trimmed cover URL, or null when the value is blank or not an allowed cover.</summary>
    public static string? NormalizeCoverUrl(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return IsSafeCoverUrl(trimmed) ? trimmed : null;
    }

    /// <summary>
    /// Rejects obvious active content in optional HTML email bodies.
    /// Prefer <see cref="SanitizeEmailHtml"/> at trust boundaries; this remains a fast post-check.
    /// </summary>
    public static bool IsSafeHtmlFragment(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return true;
        }

        if (html.Length > MaxEmailHtmlChars)
        {
            return false;
        }

        try
        {
            return !DangerousHtmlRegex().IsMatch(html);
        }
        catch (RegexMatchTimeoutException)
        {
            return false;
        }
    }

    /// <summary>
    /// Built-in react-email documents include charset <c>meta</c> tags. Those are
    /// allowed; refresh/redirect meta and other active content stay blocked.
    /// </summary>
    public static bool IsSafeTrustedEmailDocument(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return true;
        }

        if (html.Length > MaxEmailHtmlChars)
        {
            return false;
        }

        try
        {
            var withoutSafeMeta = SafeEmailMetaRegex().Replace(html, string.Empty);
            return !DangerousHtmlRegex().IsMatch(withoutSafeMeta);
        }
        catch (RegexMatchTimeoutException)
        {
            return false;
        }
    }

    /// <summary>
    /// Strip active content from email HTML (scripts, event handlers, dangerous URIs)
    /// while keeping TipTap-safe tags/attrs and <c>{{Token}}</c> href placeholders.
    /// </summary>
    public static string SanitizeEmailHtml(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return string.Empty;
        }

        html = ClipForScan(html, MaxEmailHtmlChars);
        try
        {
            var withPlaceholders = ProtectEmailTokens(html);
            var cleaned = EmailSanitizer.Value.Sanitize(withPlaceholders);
            return RestoreEmailTokens(cleaned);
        }
        catch (RegexMatchTimeoutException)
        {
            return string.Empty;
        }
    }

    public static string Encode(string? value)
        => WebUtility.HtmlEncode(value ?? string.Empty);

    private static string ClipForScan(string value, int max)
    {
        var limit = Math.Max(max, Math.Min(max * 4, MaxEmailHtmlChars));
        return value.Length <= limit ? value : value[..limit];
    }

    private static bool IsBidiOrFormat(char c)
        => c is '\u200B' or '\u200C' or '\u200D' or '\u200E' or '\u200F'
            or '\u202A' or '\u202B' or '\u202C' or '\u202D' or '\u202E'
            or '\u2066' or '\u2067' or '\u2068' or '\u2069' or '\uFEFF';

    private static string CollapseSpaces(string value)
        => SpaceRegex().Replace(value, " ");

    private static string CollapseBlankLines(string value)
        => BlankLineRegex().Replace(value.Replace('\t', ' '), "\n\n");

    private static HtmlSanitizer CreateEmailSanitizer()
    {
        var sanitizer = new HtmlSanitizer();
        sanitizer.AllowedTags.Clear();
        foreach (var tag in new[]
                 {
                     "p", "br", "a", "strong", "b", "em", "i", "u", "s",
                     "h2", "h3", "span", "div", "ul", "ol", "li",
                 })
        {
            sanitizer.AllowedTags.Add(tag);
        }

        sanitizer.AllowedAttributes.Clear();
        foreach (var attr in new[]
                 {
                     "href", "style", "class", "align", "target", "rel", "data-email-button",
                 })
        {
            sanitizer.AllowedAttributes.Add(attr);
        }

        sanitizer.AllowedCssProperties.Clear();
        foreach (var prop in new[]
                 {
                     "color", "background-color", "margin", "margin-top", "margin-bottom",
                     "margin-left", "margin-right", "padding", "padding-top", "padding-bottom",
                     "padding-left", "padding-right", "display", "text-decoration", "font-weight",
                     "font-style", "text-align", "font-size", "line-height",
                 })
        {
            sanitizer.AllowedCssProperties.Add(prop);
        }

        sanitizer.AllowedSchemes.Clear();
        sanitizer.AllowedSchemes.Add("http");
        sanitizer.AllowedSchemes.Add("https");
        // Placeholder scheme used while {{Token}} hrefs are protected across sanitize.
        sanitizer.AllowedSchemes.Add("spst-token");

        sanitizer.AllowDataAttributes = false;
        return sanitizer;
    }

    /// <summary>
    /// Map <c>href="{{CatalogUrl}}"</c> → <c>href="spst-token:CatalogUrl"</c> so HtmlSanitizer
    /// does not strip the attribute as an invalid URI.
    /// </summary>
    private static string ProtectEmailTokens(string html)
        => EmailTokenHrefRegex().Replace(html, match =>
        {
            var name = match.Groups[2].Value;
            return EmailTokenNames.Contains(name)
                ? $"href=\"spst-token:{name}\""
                : match.Value;
        });

    private static string RestoreEmailTokens(string html)
        => SpstTokenHrefRegex().Replace(html, match =>
        {
            var name = match.Groups[2].Value;
            return EmailTokenNames.Contains(name)
                ? $"href=\"{{{{{name}}}}}\""
                : match.Value;
        });

    [GeneratedRegex(
        @"<script\b|</script\b|javascript:|data\s*:|vbscript:|<iframe\b|<object\b|<embed\b|<svg\b|<math\b|<link\b|<meta\b|<base\b|<form\b|<input\b|<button\b|<textarea\b|<select\b|<style\b|</style\b|\bon\w+\s*=|expression\s*\(",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
        matchTimeoutMilliseconds: 250)]
    private static partial Regex DangerousHtmlRegex();

    [GeneratedRegex(@"<(script|style)\b[^>]*>[\s\S]*?</\1>", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex ScriptOrStyleRegex();

    [GeneratedRegex(@"<[^>]*>", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"[^\S\n]+", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex SpaceRegex();

    [GeneratedRegex(@"\n{3,}", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex BlankLineRegex();

    [GeneratedRegex(
        @"<meta\b(?![^>]*\bhttp-equiv\s*=\s*[""']?refresh)[^>]*/?>",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
        matchTimeoutMilliseconds: 250)]
    private static partial Regex SafeEmailMetaRegex();

    [GeneratedRegex(
        @"href\s*=\s*([""'])\{\{([A-Za-z][A-Za-z0-9]{0,40})\}\}\1",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
        matchTimeoutMilliseconds: 250)]
    private static partial Regex EmailTokenHrefRegex();

    [GeneratedRegex(
        @"href\s*=\s*([""'])spst-token:([A-Za-z][A-Za-z0-9]{0,40})\1",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant,
        matchTimeoutMilliseconds: 250)]
    private static partial Regex SpstTokenHrefRegex();
}
