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
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("x")]
    public async Task LookupAsync_rejects_missing_or_short_query(string? query)
    {
        var sut = CreateSut();

        var act = () => sut.LookupAsync(query);

        var ex = await act.Should().ThrowAsync<AppValidationException>();
        ex.Which.Errors.Should().ContainKey("q");
    }

    [Fact]
    public async Task LookupAsync_rejects_query_over_max_length()
    {
        var sut = CreateSut();
        var query = new string('a', BookExistenceLookupService.MaxQueryLength + 1);

        var act = () => sut.LookupAsync(query);

        await act.Should().ThrowAsync<AppValidationException>();
    }

    [Fact]
    public async Task LookupAsync_rejects_markup_in_query()
    {
        var sut = CreateSut();

        var act = () => sut.LookupAsync("<script>x</script>");

        var ex = await act.Should().ThrowAsync<AppValidationException>();
        ex.Which.Errors["q"].Should().Contain(m => m.Contains("nepovolené", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task LookupAsync_trims_query_and_searches_catalog_by_title()
    {
        var books = Substitute.For<IBooksService>();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(EmptyCatalog());
        var sut = CreateSut(books: books, searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("  Hobbit  ");

        result.Query.Should().Be("Hobbit");
        result.Isbn.Should().BeNull();
        await books.Received(1).SearchAsync(
            Arg.Is<BookQueryFilter>(f => f.Search == "Hobbit" && f.Isbn == null && f.PageSize == 8),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task LookupAsync_uses_isbn_filter_for_catalog()
    {
        var books = Substitute.For<IBooksService>();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(EmptyCatalog());
        var sut = CreateSut(books: books, isbnJson: "{}", searchJson: """{"docs":[]}""");

        await sut.LookupAsync("978-0-13-110362-7");

        await books.Received(1).SearchAsync(
            Arg.Is<BookQueryFilter>(f => f.Isbn == "9780131103627" && f.Search == null),
            Arg.Any<CancellationToken>());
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
                    PublishedYear = 1988,
                    TotalCopies = 2,
                    AvailableCopies = 1,
                },
            ],
            isbnJson: olJson,
            searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("978-0-13-110362-7");

        result.Isbn.Should().Be(isbn);
        result.CatalogExists.Should().BeTrue();
        result.CatalogTotal.Should().Be(1);
        result.CatalogMatches.Should().ContainSingle(m =>
            m.Id == bookId && m.AvailableCopies == 1 && m.PublishedYear == 1988);
        result.OnlineExists.Should().BeTrue();
        result.OnlineUnavailable.Should().BeFalse();
        result.OnlineMatches.Should().ContainSingle(m => m.Title!.Contains("C Programming"));
        result.OnlineMatches[0].SourceUrl.Should().Be("https://openlibrary.org/books/OL123M");
        result.OnlineLinks.Should().Contain(l => l.Label == "Open Library" && l.Url.Contains(isbn));
        result.OnlineLinks.Should().Contain(l => l.Label == "Google Books");
        result.OnlineLinks.Should().Contain(l => l.Label == "WorldCat" && l.Url.Contains(isbn));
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
        result.OnlineLinks.Should().Contain(l => l.Url.Contains("Hobbit"));
    }

    [Fact]
    public async Task LookupAsync_catalog_hit_with_online_miss_is_partial()
    {
        var sut = CreateSut(
            catalogHits:
            [
                new BookListItemDto
                {
                    Id = Guid.NewGuid(),
                    Title = "Školský zošit",
                    Author = "SPST",
                    TotalCopies = 4,
                    AvailableCopies = 4,
                },
            ],
            isbnJson: "{}",
            searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("Školský zošit");

        result.CatalogExists.Should().BeTrue();
        result.OnlineExists.Should().BeFalse();
        result.OnlineUnavailable.Should().BeFalse();
        result.OnlineMatches.Should().BeEmpty();
    }

    [Fact]
    public async Task LookupAsync_isbn_miss_falls_back_to_open_library_search()
    {
        var searchJson =
            """
            {
              "docs": [
                {
                  "key": "/works/OL1W",
                  "title": "Fallback title",
                  "isbn": ["9780131103627"]
                }
              ]
            }
            """;

        var sut = CreateSut(isbnJson: "{}", searchJson: searchJson);

        var result = await sut.LookupAsync("9780131103627");

        result.OnlineExists.Should().BeTrue();
        result.OnlineMatches[0].Title.Should().Be("Fallback title");
    }

    [Fact]
    public async Task LookupAsync_rewrites_unsafe_source_url()
    {
        const string isbn = "9780131103627";
        var olJson =
            $$"""
            {
              "ISBN:{{isbn}}": {
                "title": "Unsafe link",
                "url": "javascript:alert(1)"
              }
            }
            """;

        var sut = CreateSut(isbnJson: olJson, searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync(isbn);

        result.OnlineMatches.Should().ContainSingle();
        result.OnlineMatches[0].SourceUrl.Should().Be($"https://openlibrary.org/isbn/{isbn}");
    }

    [Fact]
    public async Task LookupAsync_falls_back_to_worldcat_when_open_library_misses()
    {
        var sut = CreateSut(
            isbnJson: "{}",
            searchJson: """{"docs":[]}""",
            worldCatEnabled: true,
            worldCatJson: """{"bibs":[{"title":"From WorldCat","creator":"Author","date":"2020"}]}""");

        var result = await sut.LookupAsync("9780131103627");

        result.OnlineExists.Should().BeTrue();
        result.OnlineMatches[0].Title.Should().Be("From WorldCat");
        result.OnlineMatches[0].Source.Should().Be("WorldCat");
        result.OnlineMatches[0].SourceUrl.Should().Be("https://www.worldcat.org/isbn/9780131103627");
    }

    [Fact]
    public async Task LookupAsync_online_http_failure_keeps_catalog_and_links()
    {
        var books = Substitute.For<IBooksService>();
        var bookId = Guid.NewGuid();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(new PagedResult<BookListItemDto>
            {
                Items =
                [
                    new BookListItemDto
                    {
                        Id = bookId,
                        Title = "1984",
                        Author = "Orwell",
                        Isbn = "9780451524935",
                        TotalCopies = 1,
                        AvailableCopies = 1,
                    },
                ],
                Page = 1,
                PageSize = 8,
                TotalCount = 1,
            });

        var sut = CreateSut(
            books: books,
            handler: new StatusHandler(HttpStatusCode.InternalServerError));

        var result = await sut.LookupAsync("9780451524935");

        result.CatalogExists.Should().BeTrue();
        result.OnlineExists.Should().BeFalse();
        result.OnlineUnavailable.Should().BeFalse();
        result.OnlineLinks.Should().HaveCount(3);
    }

    [Fact]
    public async Task LookupAsync_complete_miss_returns_manual_links()
    {
        var sut = CreateSut(isbnJson: "{}", searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("NeexistujuciTitulXYZ");

        result.CatalogExists.Should().BeFalse();
        result.OnlineExists.Should().BeFalse();
        result.OnlineLinks.Select(l => l.Label).Should().Equal("Open Library", "Google Books", "WorldCat");
        result.OnlineLinks[0].Url.Should().Contain("NeexistujuciTitulXYZ");
    }

    [Fact]
    public async Task LookupAsync_rethrows_cancellation()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();
        var books = Substitute.For<IBooksService>();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns<PagedResult<BookListItemDto>>(_ => throw new OperationCanceledException(cts.Token));
        var sut = CreateSut(books: books);

        var act = () => sut.LookupAsync("Hobbit", cts.Token);

        await act.Should().ThrowAsync<OperationCanceledException>();
    }

    [Fact]
    public async Task LookupAsync_encodes_title_links_for_manual_search()
    {
        var sut = CreateSut(isbnJson: "{}", searchJson: """{"docs":[]}""");

        var result = await sut.LookupAsync("Pán prsteňov");

        result.OnlineLinks[0].Url.Should().Contain(Uri.EscapeDataString("Pán prsteňov"));
        result.OnlineLinks[2].Url.Should().Contain("search.worldcat.org");
    }

    private static BookExistenceLookupService CreateSut(
        IReadOnlyList<BookListItemDto>? catalogHits = null,
        string isbnJson = "{}",
        string searchJson = """{"docs":[]}""",
        IBooksService? books = null,
        HttpMessageHandler? handler = null,
        bool worldCatEnabled = false,
        string worldCatJson = """{"bibs":[]}""")
    {
        books ??= CatalogSubstitute(catalogHits ?? []);
        handler ??= new RoutingJsonHandler(isbnJson, searchJson);
        var openLibrary = new OpenLibraryClient(new HttpClient(handler), NullLogger<OpenLibraryClient>.Instance);
        var worldCat = new WorldCatClient(
            new HttpClient(new RoutingJsonHandler(worldCatJson, worldCatJson)),
            Options.Create(new WorldCatOptions
            {
                Enabled = worldCatEnabled,
                WsKey = worldCatEnabled ? "test-key" : null,
            }),
            NullLogger<WorldCatClient>.Instance);

        return new BookExistenceLookupService(
            books,
            new IsbnCatalogLookup(openLibrary, worldCat),
            openLibrary);
    }

    private static IBooksService CatalogSubstitute(IReadOnlyList<BookListItemDto> catalogHits)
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
        return books;
    }

    private static PagedResult<BookListItemDto> EmptyCatalog() => new()
    {
        Items = [],
        Page = 1,
        PageSize = 8,
        TotalCount = 0,
    };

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

    private sealed class StatusHandler(HttpStatusCode status) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent("{}", Encoding.UTF8, "application/json"),
            });
    }
}
