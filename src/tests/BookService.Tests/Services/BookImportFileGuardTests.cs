using System.Text;
using BookService.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Http;

namespace BookService.Tests.Services;

public class BookImportFileGuardTests
{
    [Fact]
    public async Task Accepts_xlsx_zip_magic()
    {
        var file = FormFile("books.xlsx", [0x50, 0x4B, 0x03, 0x04, 0x00, 0x00]);
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".xlsx"]))
            .Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_xlsx_that_is_not_zip()
    {
        var file = FormFile("books.xlsx", Encoding.UTF8.GetBytes("not-a-spreadsheet"));
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".xlsx"]))
            .Should().BeFalse();
    }

    [Fact]
    public async Task Accepts_xml_declaration()
    {
        var file = FormFile("books.xml", Encoding.UTF8.GetBytes("<?xml version=\"1.0\"?><books/>"));
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".xml"]))
            .Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_xml_without_markup()
    {
        var file = FormFile("books.xml", Encoding.UTF8.GetBytes("title,author"));
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".xml"]))
            .Should().BeFalse();
    }

    [Fact]
    public async Task Accepts_csv_text()
    {
        var file = FormFile("books.csv", Encoding.UTF8.GetBytes("title,author\n1984,Orwell"));
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".csv"]))
            .Should().BeTrue();
    }

    [Fact]
    public async Task Rejects_csv_that_is_actually_zip()
    {
        var file = FormFile("books.csv", [0x50, 0x4B, 0x03, 0x04, 0x14, 0x00]);
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".csv"]))
            .Should().BeFalse();
    }

    [Fact]
    public async Task Rejects_extension_mismatch()
    {
        var file = FormFile("books.exe", Encoding.UTF8.GetBytes("title,author"));
        (await BookImportFileGuard.MatchesAnyAllowedAsync(file, [".csv", ".xml", ".xlsx"]))
            .Should().BeFalse();
    }

    private static FormFile FormFile(string name, byte[] bytes)
    {
        var stream = new MemoryStream(bytes);
        return new FormFile(stream, 0, bytes.Length, "file", name);
    }
}
