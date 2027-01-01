using System.Text.RegularExpressions;
using SpstKniznica.Common.Text;

namespace EmailService.Templating;

/// <summary>
/// Substitutes <c>{{Token}}</c> placeholders. HTML values are encoded so a name
/// cannot inject markup into a stored template.
/// </summary>
public static partial class EmailTemplateRenderer
{
    public static readonly string[] SuggestedTokens =
    [
        "BorrowerName",
        "BookTitle",
        "DueDate",
        "BorrowedAt",
        "ReturnedAt",
        "CatalogUrl",
        "MyLibraryUrl",
    ];

    public static string ApplyPlain(string template, IReadOnlyDictionary<string, string> tokens)
        => TokenRegex().Replace(template, match => Lookup(match, tokens, encode: false));

    public static string ApplyHtml(string template, IReadOnlyDictionary<string, string> tokens)
        => TokenRegex().Replace(template, match => Lookup(match, tokens, encode: true));

    private static string Lookup(Match match, IReadOnlyDictionary<string, string> tokens, bool encode)
    {
        var name = match.Groups[1].Value;
        if (!tokens.TryGetValue(name, out var value))
        {
            return match.Value;
        }

        return encode ? HtmlSafety.Encode(value) : value;
    }

    [GeneratedRegex(@"\{\{([A-Za-z][A-Za-z0-9]{0,40})\}\}", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial Regex TokenRegex();
}
