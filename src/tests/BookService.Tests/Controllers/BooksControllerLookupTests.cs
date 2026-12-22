using System.Net;
using System.Security.Claims;
using System.Text;
using BookService.Controllers;
using BookService.DTOs;
using BookService.Interfaces;
using BookService.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Pagination;

namespace BookService.Tests.Controllers;

public class BooksControllerLookupTests
{
    [Fact]
    public async Task LookupIsbn_returns_ok_when_found()
    {
        const string isbn = "9780131103627";
        var olJson =
            $$"""
            {
              "ISBN:{{isbn}}": {
                "title": "The C Programming Language",
                "url": "https://openlibrary.org/books/OL123M"
              }
            }
            """;
        var sut = CreateSut(olJson, """{"docs":[]}""");

        var result = await sut.LookupIsbn(isbn, CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<IsbnLookupResult>().Subject;
        dto.Title.Should().Be("The C Programming Language");
        dto.Isbn.Should().Be(isbn);
    }

    [Fact]
    public async Task LookupIsbn_returns_not_found_when_missing()
    {
        var sut = CreateSut("{}", """{"docs":[]}""");

        var result = await sut.LookupIsbn("9780131103627", CancellationToken.None);

        result.Result.Should().BeOfType<NotFoundResult>();
    }

    [Fact]
    public async Task LookupExistence_returns_ok_payload()
    {
        var books = Substitute.For<IBooksService>();
        books.SearchAsync(Arg.Any<BookQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(new PagedResult<BookListItemDto>
            {
                Items = [],
                Page = 1,
                PageSize = 8,
                TotalCount = 0,
            });
        var sut = CreateSut(
            """
            {
              "docs": [
                { "key": "/works/OL45804W", "title": "The Hobbit", "author_name": ["Tolkien"] }
              ]
            }
            """,
            """
            {
              "docs": [
                { "key": "/works/OL45804W", "title": "The Hobbit", "author_name": ["Tolkien"] }
              ]
            }
            """,
            books);

        var result = await sut.LookupExistence("Hobbit", CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        var dto = ok.Value.Should().BeOfType<BookExistenceLookupResult>().Subject;
        dto.Query.Should().Be("Hobbit");
        dto.CatalogExists.Should().BeFalse();
        dto.OnlineExists.Should().BeTrue();
        dto.OnlineLinks.Should().HaveCount(3);
    }

    [Fact]
    public async Task LookupExistence_rejects_short_query()
    {
        var sut = CreateSut("{}", """{"docs":[]}""");

        var act = () => sut.LookupExistence("x", CancellationToken.None);

        await act.Should().ThrowAsync<AppValidationException>();
    }

    private static BooksController CreateSut(
        string isbnOrSearchJson,
        string searchJson,
        IBooksService? books = null)
    {
        books ??= Substitute.For<IBooksService>();
        var handler = new RoutingJsonHandler(isbnOrSearchJson, searchJson);
        var openLibrary = new OpenLibraryClient(new HttpClient(handler), NullLogger<OpenLibraryClient>.Instance);
        var isbn = new IsbnCatalogLookup(
            openLibrary,
            new WorldCatClient(
                new HttpClient(),
                Options.Create(new WorldCatOptions { Enabled = false }),
                NullLogger<WorldCatClient>.Instance));
        var turnstile = new TurnstileVerifier(
            new HttpClient(),
            Options.Create(new TurnstileOptions { Enabled = false }),
            NullLogger<TurnstileVerifier>.Instance);
        var db = new BookService.Data.BookDbContext(
            new DbContextOptionsBuilder<BookService.Data.BookDbContext>()
                .UseSqlite("Data Source=:memory:")
                .Options);
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, AppRoles.Librarian)],
            authenticationType: "test");

        return new BooksController(
            books,
            new CopyLabelService(db),
            isbn,
            new BookExistenceLookupService(books, isbn, openLibrary),
            turnstile,
            Substitute.For<IAuditLogger>(),
            NullLogger<BooksController>.Instance)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) },
            },
        };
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
