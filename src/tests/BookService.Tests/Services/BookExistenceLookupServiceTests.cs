using System.Net;
using System.Text;
using BookService.DTOs;
using BookService.Interfaces;
using BookService.Services;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Pagination;

namespace BookService.Tests.Services;

public class BookExistenceLookupServiceTests
{
    [Fact]
    public async Task LookupAsync_rejects_short_query()
    {
        var sut = CreateSut(catalogHits: [], isbnJson: "{}", searchJson: """{"docs":[]}""");

        var act = () => sut.LookupAsync("x");

        await act.Should().ThrowAsync<AppValidationException>();
    }

    [Fact]
    public async Task LookupAsync_reports_catalog_and_online_hits_for_isbn()
    {
        const string isbn = "9780131103627";
        var bookId = Guid.NewGuid();
        var olJson =
            $$"""
            {
              "ISBN:{{isbn}}": {
                "title": "The C Programming Language",
                "authors": [{"name": "Kernighan"}],
                "url": "https://openlibrary.org/books/OL123M"
              }
            }
            """;

        var sut = CreateSut(
            catalogHits:
            [
                new BookListItemDto
                {
                    Id = bookId,
                    Title = "The C Programming Language",
                    Author = "Kernighan",
                    Isbn = isbn,
                    TotalCopies = 2,
                    AvailableCopies = 1,
                },
            ],
            isbnJson: olJson,
            searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("978-0-13-110362-7");

        result.Isbn.Should().Be(isbn);
        result.CatalogExists.Should().BeTrue();
        result.CatalogMatches.Should().ContainSingle(m => m.Id == bookId);
        result.OnlineExists.Should().BeTrue();
        result.OnlineMatches.Should().ContainSingle(m => m.Title!.Contains("C Programming"));
        result.OnlineLinks.Should().Contain(l => l.Label == "Open Library" && l.Url.Contains(isbn));
        result.OnlineLinks.Should().Contain(l => l.Label == "Google Books");
    }

    [Fact]
    public async Task LookupAsync_title_search_can_miss_catalog_and_hit_online()
    {
        var searchJson =
            """
            {
              "docs": [
                {
                  "key": "/works/OL45804W",
                  "title": "The Hobbit",
                  "author_name": ["Tolkien"],
                  "isbn": ["9780261102217"]
                }
              ]
            }
            """;

        var sut = CreateSut(catalogHits: [], isbnJson: "{}", searchJson: searchJson);

        var result = await sut.LookupAsync("Hobbit");

        result.Isbn.Should().BeNull();
        result.CatalogExists.Should().BeFalse();
        result.OnlineExists.Should().BeTrue();
        result.OnlineMatches[0].Title.Should().Be("The Hobbit");
        result.OnlineLinks.Should().Contain(l => l.Url.Contains("openlibrary.org/search"));
    }

    private static BookExistenceLookupService CreateSut(
        IReadOnlyList<BookListItemDto> catalogHits,
        string isbnJson,
        string searchJson)
    {
        var books = Substitute.For<IBooksService>();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(new PagedResult<BookListItemDto>
            {
                Items = catalogHits.ToList(),
                Page = 1,
                PageSize = 8,
                TotalCount = catalogHits.Count,
            });

        var handler = new RoutingJsonHandler(isbnJson, searchJson);
        var openLibrary = new OpenLibraryClient(new HttpClient(handler), NullLogger<OpenLibraryClient>.Instance);
        var worldCat = new WorldCatClient(
            new HttpClient(new RoutingJsonHandler("{}", "{}")),
            Options.Create(new WorldCatOptions { Enabled = false }),
            NullLogger<WorldCatClient>.Instance);

        return new BookExistenceLookupService(
            books,
            new IsbnCatalogLookup(openLibrary, worldCat),
            openLibrary);
    }

    private sealed class RoutingJsonHandler(string isbnJson, string searchJson) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            var url = request.RequestUri?.ToString() ?? "";
            var json = url.Contains("search.json", StringComparison.OrdinalIgnoreCase)
                ? searchJson
                : isbnJson;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            });
        }
    }
}
