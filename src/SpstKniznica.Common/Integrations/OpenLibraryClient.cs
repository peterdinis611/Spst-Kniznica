using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace SpstKniznica.Common.Integrations;

public sealed class OpenLibraryClient(HttpClient http, ILogger<OpenLibraryClient> logger)
{
    public async Task<IsbnLookupResult?> LookupByIsbnAsync(string isbn, CancellationToken cancellationToken = default)
    {
        var normalized = OpenLibraryCovers.NormalizeIsbn(isbn);
        if (normalized is null) return null;

        try
        {
            var url =
                $"https://openlibrary.org/api/books?bibkeys=ISBN:{normalized}&format=json&jscmd=data";
            using var response = await http.GetAsync(url, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug("Open Library returned {Status} for ISBN {Isbn}", (int)response.StatusCode, normalized);
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
            if (!doc.RootElement.TryGetProperty($"ISBN:{normalized}", out var book)
                && !doc.RootElement.TryGetProperty($"ISBN:{isbn}", out book))
            {
                // OL sometimes keys by the requested string variant
                var first = doc.RootElement.EnumerateObject().FirstOrDefault();
                if (first.Value.ValueKind != JsonValueKind.Object) return null;
                book = first.Value;
            }

            var authors = book.TryGetProperty("authors", out var authorsEl) && authorsEl.ValueKind == JsonValueKind.Array
                ? string.Join(", ", authorsEl.EnumerateArray()
                    .Select(a => a.TryGetProperty("name", out var n) ? n.GetString() : null)
                    .Where(s => !string.IsNullOrWhiteSpace(s)))
                : null;

            var publishers = book.TryGetProperty("publishers", out var pubs) && pubs.ValueKind == JsonValueKind.Array
                ? pubs.EnumerateArray()
                    .Select(p => p.TryGetProperty("name", out var n) ? n.GetString() : null)
                    .FirstOrDefault(s => !string.IsNullOrWhiteSpace(s))
                : null;

            int? year = null;
            if (book.TryGetProperty("publish_date", out var dateEl))
            {
                var date = dateEl.GetString();
                if (!string.IsNullOrWhiteSpace(date))
                {
                    var digits = new string(date.Where(char.IsDigit).Take(4).ToArray());
                    if (int.TryParse(digits, out var y) && y is >= 1000 and <= 2100) year = y;
                }
            }

            int? pages = null;
            if (book.TryGetProperty("number_of_pages", out var pagesEl) && pagesEl.TryGetInt32(out var p))
            {
                pages = p;
            }

            var title = book.TryGetProperty("title", out var titleEl) ? titleEl.GetString() : null;
            var subtitle = book.TryGetProperty("subtitle", out var subEl) ? subEl.GetString() : null;
            var olUrl = book.TryGetProperty("url", out var urlEl) ? urlEl.GetString() : null;
            var cover = OpenLibraryCovers.ForIsbn(normalized);

            if (string.IsNullOrWhiteSpace(title)) return null;

            return new IsbnLookupResult
            {
                Isbn = normalized,
                Title = title,
                Subtitle = subtitle,
                Authors = authors,
                Publisher = publishers,
                PublishedYear = year,
                PageCount = pages,
                CoverUrl = cover,
                Source = "OpenLibrary",
                SourceUrl = olUrl,
            };
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Open Library lookup failed for ISBN {Isbn}", normalized);
            return null;
        }
    }

    /// <summary>Title / author / free-text search against Open Library.</summary>
    public async Task<IReadOnlyList<OnlineBookHit>> SearchAsync(
        string query,
        int limit = 8,
        CancellationToken cancellationToken = default)
    {
        var trimmed = query.Trim();
        if (trimmed.Length is < 2 or > 120) return [];

        limit = Math.Clamp(limit, 1, 12);

        try
        {
            var url =
                $"https://openlibrary.org/search.json?q={Uri.EscapeDataString(trimmed)}&limit={limit}&fields=key,title,author_name,isbn,first_publish_year,cover_i,publisher";
            using var response = await http.GetAsync(url, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug("Open Library search returned {Status} for {Query}", (int)response.StatusCode, trimmed);
                return [];
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
            if (!doc.RootElement.TryGetProperty("docs", out var docs) || docs.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var hits = new List<OnlineBookHit>(limit);
            foreach (var item in docs.EnumerateArray())
            {
                var title = Clip(ReadString(item, "title"), 240);
                if (string.IsNullOrWhiteSpace(title)) continue;

                var authors = item.TryGetProperty("author_name", out var authorsEl) && authorsEl.ValueKind == JsonValueKind.Array
                    ? Clip(string.Join(", ", authorsEl.EnumerateArray()
                        .Select(a => a.GetString())
                        .Where(s => !string.IsNullOrWhiteSpace(s))), 240)
                    : null;

                var publisher = item.TryGetProperty("publisher", out var pubs) && pubs.ValueKind == JsonValueKind.Array
                    ? Clip(pubs.EnumerateArray().Select(p => p.GetString()).FirstOrDefault(s => !string.IsNullOrWhiteSpace(s)), 160)
                    : null;

                string? isbn = null;
                if (item.TryGetProperty("isbn", out var isbnEl) && isbnEl.ValueKind == JsonValueKind.Array)
                {
                    foreach (var candidate in isbnEl.EnumerateArray())
                    {
                        isbn = OpenLibraryCovers.NormalizeIsbn(candidate.GetString());
                        if (isbn is not null) break;
                    }
                }

                int? year = null;
                if (item.TryGetProperty("first_publish_year", out var yearEl) && yearEl.TryGetInt32(out var y) && y is >= 1000 and <= 2100)
                {
                    year = y;
                }

                string? cover = isbn is not null ? OpenLibraryCovers.ForIsbn(isbn, 'M') : null;
                if (cover is null && item.TryGetProperty("cover_i", out var coverEl) && coverEl.TryGetInt32(out var coverId) && coverId > 0)
                {
                    cover = $"https://covers.openlibrary.org/b/id/{coverId}-M.jpg";
                }

                var key = ReadString(item, "key");
                string? sourceUrl = null;
                if (!string.IsNullOrWhiteSpace(key) && key.StartsWith("/works/", StringComparison.Ordinal) && key.Length < 80)
                {
                    sourceUrl = "https://openlibrary.org" + key;
                }

                hits.Add(new OnlineBookHit
                {
                    Isbn = isbn,
                    Title = title,
                    Authors = authors,
                    Publisher = publisher,
                    PublishedYear = year,
                    CoverUrl = cover,
                    Source = "OpenLibrary",
                    SourceUrl = sourceUrl,
                });

                if (hits.Count >= limit) break;
            }

            return hits;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Open Library search failed for {Query}", trimmed);
            return [];
        }
    }

    private static string? ReadString(JsonElement el, string name)
        => el.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;

    private static string? Clip(string? value, int max)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= max ? trimmed : trimmed[..max];
    }
}
