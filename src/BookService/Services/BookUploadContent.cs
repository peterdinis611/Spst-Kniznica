namespace BookService.Services;

/// <summary>
/// Magic-byte / content sniffing for catalog import uploads.
/// Extension checks alone let a renamed executable or zip through.
/// </summary>
public static class BookUploadContent
{
    public static async Task<bool> MatchesExtensionAsync(
        IFormFile file,
        string extension,
        CancellationToken cancellationToken = default)
    {
        await using var stream = file.OpenReadStream();
        return await MatchesAsync(stream, extension, cancellationToken);
    }

    public static async Task<bool> MatchesAsync(
        Stream stream,
        string extension,
        CancellationToken cancellationToken = default)
    {
        if (stream.CanSeek)
        {
            stream.Position = 0;
        }

        var header = new byte[512];
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length), cancellationToken);
        if (read <= 0) return false;

        var ext = extension.StartsWith('.') ? extension : $".{extension}";
        return ext.ToLowerInvariant() switch
        {
            ".xlsx" => IsZip(header, read),
            ".xml" => LooksLikeXml(header, read),
            ".csv" => LooksLikeCsv(header, read),
            _ => false,
        };
    }

    private static bool IsZip(byte[] header, int read) =>
        read >= 4
        && header[0] == (byte)'P'
        && header[1] == (byte)'K'
        && (header[2] == 0x03 || header[2] == 0x05 || header[2] == 0x07)
        && (header[3] == 0x04 || header[3] == 0x06 || header[3] == 0x08);

    private static bool LooksLikeCsv(byte[] header, int read)
    {
        if (IsZip(header, read) || IsPe(header, read) || IsElf(header, read))
        {
            return false;
        }

        var start = 0;
        if (read >= 3 && header[0] == 0xEF && header[1] == 0xBB && header[2] == 0xBF)
        {
            start = 3;
        }

        for (var i = start; i < read; i++)
        {
            if (header[i] == 0) return false;
        }

        return true;
    }

    private static bool LooksLikeXml(byte[] header, int read)
    {
        var start = 0;
        if (read >= 3 && header[0] == 0xEF && header[1] == 0xBB && header[2] == 0xBF)
        {
            start = 3;
        }

        while (start < read && IsXmlWhitespace(header[start]))
        {
            start++;
        }

        return start < read && header[start] == (byte)'<';
    }

    private static bool IsXmlWhitespace(byte value) =>
        value is 0x09 or 0x0A or 0x0D or 0x20;

    private static bool IsPe(byte[] header, int read) =>
        read >= 2 && header[0] == (byte)'M' && header[1] == (byte)'Z';

    private static bool IsElf(byte[] header, int read) =>
        read >= 4
        && header[0] == 0x7F
        && header[1] == (byte)'E'
        && header[2] == (byte)'L'
        && header[3] == (byte)'F';
}
