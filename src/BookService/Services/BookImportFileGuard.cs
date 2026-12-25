namespace BookService.Services;

/// <summary>
/// Extension-only uploads can smuggle executables renamed to .csv/.xml/.xlsx.
/// Sniff the first bytes before the importer parses the stream.
/// </summary>
public static class BookImportFileGuard
{
    private const int HeaderBytes = 512;

    public static async Task<bool> MatchesExtensionAsync(
        IFormFile file,
        string extension,
        CancellationToken cancellationToken = default)
    {
        if (file.Length <= 0)
        {
            return false;
        }

        await using var stream = file.OpenReadStream();
        var buffer = new byte[HeaderBytes];
        var read = await stream.ReadAsync(buffer.AsMemory(0, HeaderBytes), cancellationToken);
        if (read <= 0)
        {
            return false;
        }

        var header = buffer.AsSpan(0, read);
        return extension.ToLowerInvariant() switch
        {
            ".xlsx" => IsZip(header),
            ".xml" => IsXml(header),
            ".csv" => IsCsvText(header),
            _ => false,
        };
    }

    public static async Task<bool> MatchesAnyAllowedAsync(
        IFormFile file,
        IReadOnlyCollection<string> allowedExtensions,
        CancellationToken cancellationToken = default)
    {
        var ext = Path.GetExtension(file.FileName ?? string.Empty);
        if (!allowedExtensions.Any(a => ext.Equals(a, StringComparison.OrdinalIgnoreCase)))
        {
            return false;
        }

        return await MatchesExtensionAsync(file, ext, cancellationToken);
    }

    private static bool IsZip(ReadOnlySpan<byte> header) =>
        header.Length >= 4
        && header[0] == (byte)'P'
        && header[1] == (byte)'K'
        && (header[2] == 0x03 || header[2] == 0x05 || header[2] == 0x07)
        && (header[3] == 0x04 || header[3] == 0x06 || header[3] == 0x08);

    private static bool IsXml(ReadOnlySpan<byte> header)
    {
        var text = DecodeText(header);
        if (text is null) return false;
        var trimmed = text.TrimStart();
        return trimmed.StartsWith('<');
    }

    private static bool IsCsvText(ReadOnlySpan<byte> header)
    {
        if (IsZip(header) || LooksLikeBinary(header))
        {
            return false;
        }

        var text = DecodeText(header);
        if (text is null) return false;
        foreach (var ch in text)
        {
            if (ch == '\0') return false;
            if (char.IsControl(ch) && ch is not '\r' and not '\n' and not '\t')
            {
                return false;
            }
        }

        return true;
    }

    private static bool LooksLikeBinary(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 2 && header[0] == (byte)'M' && header[1] == (byte)'Z')
        {
            return true;
        }

        if (header.Length >= 4
            && header[0] == 0x7F
            && header[1] == (byte)'E'
            && header[2] == (byte)'L'
            && header[3] == (byte)'F')
        {
            return true;
        }

        return header.Contains((byte)0);
    }

    private static string? DecodeText(ReadOnlySpan<byte> header)
    {
        try
        {
            if (header.Length >= 3 && header[0] == 0xEF && header[1] == 0xBB && header[2] == 0xBF)
            {
                return System.Text.Encoding.UTF8.GetString(header[3..]);
            }

            if (header.Length >= 2 && header[0] == 0xFF && header[1] == 0xFE)
            {
                return System.Text.Encoding.Unicode.GetString(header[2..]);
            }

            if (header.Length >= 2 && header[0] == 0xFE && header[1] == 0xFF)
            {
                return System.Text.Encoding.BigEndianUnicode.GetString(header[2..]);
            }

            return System.Text.Encoding.UTF8.GetString(header);
        }
        catch (System.Text.DecoderFallbackException)
        {
            return null;
        }
    }
}
