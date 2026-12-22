using System.Net;
using System.Text;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using SpstKniznica.Common.Integrations;

namespace SpstKniznica.Common.Tests.Integrations;

public class OpenLibraryClientTests
{
    [Fact]
    public async Task LookupByIsbnAsync_maps_open_library_payload()
    {
        const string isbn = "9780131103627";
        var json =
            $$"""
            {
              "ISBN:{{isbn}}": {
                "title": "The C Programming Language",
                "subtitle": "2nd Edition",
                "authors": [{"name": "Brian W. Kernighan"}],
                "publishers": [{"name": "Prentice Hall"}],
                "publish_date": "1988",
                "number_of_pages": 272,
                "url": "https://openlibrary.org/books/OL123M"
              }
            }
            """;

        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var result = await client.LookupByIsbnAsync("978-0-13-110362-7");

        result.Should().NotBeNull();
        result!.Title.Should().Be("The C Programming Language");
        result.Subtitle.Should().Be("2nd Edition");
        result.Authors.Should().Contain("Kernighan");
        result.Publisher.Should().Be("Prentice Hall");
        result.PublishedYear.Should().Be(1988);
        result.PageCount.Should().Be(272);
        result.CoverUrl.Should().Contain(isbn);
        result.Source.Should().Be("OpenLibrary");
    }

    [Fact]
    public async Task LookupByIsbnAsync_returns_null_when_missing()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("{}")),
            NullLogger<OpenLibraryClient>.Instance);

        var result = await client.LookupByIsbnAsync("9780131103627");
        result.Should().BeNull();
    }

    [Fact]
    public async Task LookupByIsbnAsync_returns_null_for_invalid_isbn()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("{}")),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.LookupByIsbnAsync("abc")).Should().BeNull();
    }

    [Fact]
    public async Task SearchAsync_maps_open_library_docs()
    {
        var json =
            """
            {
              "docs": [
                {
                  "key": "/works/OL45804W",
                  "title": "The Hobbit",
                  "author_name": ["J. R. R. Tolkien"],
                  "isbn": ["9780261102217"],
                  "first_publish_year": 1937,
                  "publisher": ["Allen & Unwin"],
                  "cover_i": 6979861
                }
              ]
            }
            """;

        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var hits = await client.SearchAsync("hobbit");

        hits.Should().ContainSingle();
        hits[0].Title.Should().Be("The Hobbit");
        hits[0].Authors.Should().Contain("Tolkien");
        hits[0].Isbn.Should().Be("9780261102217");
        hits[0].PublishedYear.Should().Be(1937);
        hits[0].SourceUrl.Should().Be("https://openlibrary.org/works/OL45804W");
        hits[0].CoverUrl.Should().Contain("9780261102217");
    }

    [Fact]
    public async Task SearchAsync_returns_empty_for_short_query()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("""{"docs":[]}""")),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.SearchAsync("a")).Should().BeEmpty();
    }

    [Fact]
    public async Task SearchAsync_returns_empty_for_too_long_query()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("""{"docs":[{"title":"Nope"}]}""")),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.SearchAsync(new string('a', 121))).Should().BeEmpty();
    }

    [Fact]
    public async Task SearchAsync_returns_empty_when_docs_missing()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("""{"numFound":0}""")),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.SearchAsync("hobbit")).Should().BeEmpty();
    }

    [Fact]
    public async Task SearchAsync_skips_docs_without_title()
    {
        var json =
            """
            {
              "docs": [
                { "key": "/works/OL1W" },
                { "title": "Kept", "author_name": ["A"] }
              ]
            }
            """;
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var hits = await client.SearchAsync("kept");

        hits.Should().ContainSingle(h => h.Title == "Kept");
    }

    [Fact]
    public async Task SearchAsync_uses_cover_id_when_isbn_missing()
    {
        var json =
            """
            {
              "docs": [
                { "title": "No isbn", "cover_i": 42, "key": "/works/OL2W" }
              ]
            }
            """;
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var hits = await client.SearchAsync("cover");

        hits.Should().ContainSingle();
        hits[0].CoverUrl.Should().Be("https://covers.openlibrary.org/b/id/42-M.jpg");
        hits[0].Isbn.Should().BeNull();
    }

    [Fact]
    public async Task SearchAsync_ignores_unsafe_work_keys()
    {
        var json =
            """
            {
              "docs": [
                { "title": "Bad key", "key": "https://evil.example/works/OL1W" }
              ]
            }
            """;
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var hits = await client.SearchAsync("bad");

        hits.Should().ContainSingle();
        hits[0].SourceUrl.Should().BeNull();
    }

    [Fact]
    public async Task SearchAsync_returns_empty_on_http_error()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new StatusHandler(HttpStatusCode.BadGateway)),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.SearchAsync("hobbit")).Should().BeEmpty();
    }

    [Fact]
    public async Task SearchAsync_returns_empty_on_malformed_json()
    {
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler("not-json")),
            NullLogger<OpenLibraryClient>.Instance);

        (await client.SearchAsync("hobbit")).Should().BeEmpty();
    }

    [Fact]
    public async Task SearchAsync_clamps_limit_and_encodes_query()
    {
        var handler = new CapturingHandler("""{"docs":[]}""");
        var client = new OpenLibraryClient(
            new HttpClient(handler),
            NullLogger<OpenLibraryClient>.Instance);

        await client.SearchAsync("pán prsteňov", limit: 99);

        handler.LastUrl.Should().Contain("limit=12");
        handler.LastUrl.Should().Contain(Uri.EscapeDataString("pán prsteňov"));
    }

    [Fact]
    public async Task SearchAsync_honors_limit()
    {
        var json =
            """
            {
              "docs": [
                { "title": "One" },
                { "title": "Two" },
                { "title": "Three" }
              ]
            }
            """;
        var client = new OpenLibraryClient(
            new HttpClient(new FixedJsonHandler(json)),
            NullLogger<OpenLibraryClient>.Instance);

        var hits = await client.SearchAsync("x1", limit: 2);

        hits.Should().HaveCount(2);
        hits.Select(h => h.Title).Should().Equal("One", "Two");
    }

    private sealed class FixedJsonHandler(string json) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            });
    }

    private sealed class StatusHandler(HttpStatusCode status) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent("{}", Encoding.UTF8, "application/json")
            });
    }

    private sealed class CapturingHandler(string json) : HttpMessageHandler
    {
        public string? LastUrl { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            LastUrl = request.RequestUri?.OriginalString;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            });
        }
    }
}
