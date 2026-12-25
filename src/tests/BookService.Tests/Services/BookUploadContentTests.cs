using System.Text;
using BookService.Services;
using FluentAssertions;

namespace BookService.Tests.Services;

public class BookUploadContentTests
{
    [Fact]
    public async Task Accepts_xlsx_zip_magic()
    {
        await using var stream = new MemoryStream([(byte)'P', (byte)'K', 0x03, 0x04, 0x00]);
        (await BookUploadContent.MatchesAsync(stream, ".xlsx")).Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_xlsx_that_is_not_zip()
    {
        await using var stream = new MemoryStream("not-an-excel"u8.ToArray());
        (await BookUploadContent.MatchesAsync(stream, ".xlsx")).Should().BeFalse();
    }

    [Fact]
    public async Task Accepts_xml_with_bom_and_whitespace()
    {
        var bytes = Encoding.UTF8.GetPreamble().Concat("  \n<books/>"u8.ToArray()).ToArray();
        await using var stream = new MemoryStream(bytes);
        (await BookUploadContent.MatchesAsync(stream, ".xml")).Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_xml_that_is_csv()
    {
        await using var stream = new MemoryStream("isbn,title"u8.ToArray());
        (await BookUploadContent.MatchesAsync(stream, ".xml")).Should().BeFalse();
    }

    [Fact]
    public async Task Rejects_csv_with_nul_or_pe_header()
    {
        await using var nul = new MemoryStream([(byte)'a', 0x00, (byte)'b']);
        (await BookUploadContent.MatchesAsync(nul, ".csv")).Should().BeFalse();

        await using var pe = new MemoryStream([(byte)'M', (byte)'Z', 0x90, 0x00]);
        (await BookUploadContent.MatchesAsync(pe, ".csv")).Should().BeFalse();
    }

    [Fact]
    public async Task Accepts_plain_csv()
    {
        await using var stream = new MemoryStream("isbn,title,author\n"u8.ToArray());
        (await BookUploadContent.MatchesAsync(stream, ".csv")).Should().BeTrue();
    }
}
