namespace SpstKniznica.Common.Text;

public static class SearchTokens
{
    public static IReadOnlyList<string> Split(string? search, int maxTokens = 6)
    {
        if (string.IsNullOrWhiteSpace(search))
        {
            return [];
        }

        return search
            .Split([' ', '\t', ',', ';', '/', '+'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(TextFold.Fold)
            .Where(token => token.Length > 0)
            .Distinct(StringComparer.Ordinal)
            .Take(Math.Clamp(maxTokens, 1, 12))
            .ToList();
    }
}
