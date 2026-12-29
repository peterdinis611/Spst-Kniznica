using AuthorService.DTOs;
using AuthorService.Exceptions;
using AuthorService.Interfaces;
using AuthorService.Models;
using AuthorService.Services;
using AuthorService.Validators;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using SpstKniznica.Caching;
using SpstKniznica.Common.Messaging;

namespace AuthorService.Tests.Services;

public class AuthorAppServiceTests
{
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly IAuthorRepository _authors = Substitute.For<IAuthorRepository>();
    private readonly IRelationBookCountLookup _relationBookCount =
        Substitute.For<IRelationBookCountLookup>();
    private readonly RecordingEventPublisher _events = new();
    private readonly AuthorAppService _sut;

    public AuthorAppServiceTests()
    {
        _unitOfWork.Authors.Returns(_authors);
        _sut = new AuthorAppService(
            _unitOfWork,
            new NullAppCache(),
            _events,
            _relationBookCount,
            new CreateAuthorRequestValidator(),
            new UpdateAuthorRequestValidator(),
            NullLogger<AuthorAppService>.Instance);
    }

    [Fact]
    public async Task CreateAsync_persists_trimmed_author_and_publishes_event()
    {
        Author? saved = null;
        _authors.NameExistsAsync(Arg.Any<string>(), null, Arg.Any<CancellationToken>()).Returns(false);
        _authors.AddAsync(Arg.Do<Author>(a => saved = a), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        var dto = await _sut.CreateAsync(new CreateAuthorRequest
        {
            Name = "  Ján Kováč  ",
            Biography = "  ",
            Nationality = " SK ",
            BirthYear = 1970,
            WikidataId = " Q42 ",
            ViafId = " 102333412 ",
            ProfileUrl = " https://www.wikidata.org/wiki/Q42 ",
        });

        saved.Should().NotBeNull();
        saved!.Name.Should().Be("Ján Kováč");
        saved.Biography.Should().BeNull();
        saved.Nationality.Should().Be("SK");
        saved.WikidataId.Should().Be("Q42");
        saved.ViafId.Should().Be("102333412");
        saved.ProfileUrl.Should().Be("https://www.wikidata.org/wiki/Q42");
        dto.Name.Should().Be("Ján Kováč");
        dto.WikidataId.Should().Be("Q42");
        _events.Events.Should().ContainSingle(e => e is AuthorCreatedEvent);
    }

    [Fact]
    public async Task CreateAsync_rejects_duplicate_name()
    {
        _authors.NameExistsAsync("Ján Kováč", null, Arg.Any<CancellationToken>()).Returns(true);

        var act = async () => await _sut.CreateAsync(new CreateAuthorRequest
        {
            Name = "Ján Kováč"
        });

        await act.Should().ThrowAsync<AppValidationException>()
            .Where(ex => ex.Errors.ContainsKey("Name"));
    }

    [Fact]
    public async Task SearchAsync_maps_paged_authors()
    {
        var author = new Author
        {
            Id = Guid.NewGuid(),
            Name = "Ján Kováč",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        _authors.FindAsync(Arg.Any<AuthorQueryFilter>(), Arg.Any<CancellationToken>())
            .Returns(new SpstKniznica.Common.Pagination.PagedResult<Author>
            {
                Items = [author],
                Page = 1,
                PageSize = 10,
                TotalCount = 1,
            });

        var result = await _sut.SearchAsync(new AuthorQueryFilter
        {
            Page = 1,
            PageSize = 10,
            Search = "Kováč",
        });

        result.TotalCount.Should().Be(1);
        result.Items.Should().ContainSingle().Which.Name.Should().Be("Ján Kováč");
        await _authors.Received(1).FindAsync(
            Arg.Is<AuthorQueryFilter>(f => f.Search == "Kováč"),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task SearchByCursorAsync_maps_cursor_page()
    {
        var author = new Author
        {
            Id = Guid.NewGuid(),
            Name = "Cursor Autor",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        _authors.FindByCursorAsync(Arg.Any<AuthorCursorFilter>(), Arg.Any<CancellationToken>())
            .Returns(new SpstKniznica.Common.Pagination.CursorPage<Author>
            {
                Items = [author],
                NextCursor = "next-token",
                HasMore = true,
            });

        var result = await _sut.SearchByCursorAsync(new AuthorCursorFilter
        {
            Limit = 5,
            Cursor = "prev",
        });

        result.HasMore.Should().BeTrue();
        result.NextCursor.Should().Be("next-token");
        result.Items.Should().ContainSingle().Which.Name.Should().Be("Cursor Autor");
    }

    [Fact]
    public async Task GetByIdAsync_throws_when_missing()
    {
        var id = Guid.NewGuid();
        _authors.GetByIdAsync(id, Arg.Any<CancellationToken>()).Returns((Author?)null);

        var act = async () => await _sut.GetByIdAsync(id);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Fact]
    public async Task GetByIdAsync_attaches_fresh_book_count()
    {
        var id = Guid.Parse("b2222222-2222-4222-8222-222222222006");
        _authors.GetByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Author
        {
            Id = id,
            Name = "Morgan Housel",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });
        _relationBookCount.GetAuthorBookCountAsync(id, Arg.Any<CancellationToken>())
            .Returns(7);

        var dto = await _sut.GetByIdAsync(id);

        dto.Id.Should().Be(id);
        dto.Name.Should().Be("Morgan Housel");
        dto.BookCount.Should().Be(7);
    }

    [Fact]
    public async Task GetByIdAsync_keeps_zero_when_relation_lookup_returns_null()
    {
        var id = Guid.NewGuid();
        _authors.GetByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Author
        {
            Id = id,
            Name = "Neznámy",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });
        _relationBookCount.GetAuthorBookCountAsync(id, Arg.Any<CancellationToken>())
            .Returns((int?)null);

        var dto = await _sut.GetByIdAsync(id);

        dto.BookCount.Should().Be(0);
    }

    [Fact]
    public async Task GetByIdsAsync_loads_missing_authors_in_one_query()
    {
        var first = Guid.NewGuid();
        var second = Guid.NewGuid();
        _authors.GetByIdsAsync(Arg.Any<IReadOnlyList<Guid>>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var ids = call.ArgAt<IReadOnlyList<Guid>>(0);
                IReadOnlyList<Author> rows = ids.Select(id => new Author
                {
                    Id = id,
                    Name = id == first ? "Prvý" : "Druhý",
                    IsActive = true,
                    CreatedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow,
                }).ToList();
                return rows;
            });

        var items = await _sut.GetByIdsAsync([first, second]);

        items.Select(item => item.Name).Should().Equal("Prvý", "Druhý");
        await _authors.Received(1).GetByIdsAsync(Arg.Any<IReadOnlyList<Guid>>(), Arg.Any<CancellationToken>());
        await _relationBookCount.DidNotReceive()
            .GetAuthorBookCountAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task UpdateAsync_trims_fields_and_publishes_event()
    {
        var id = Guid.NewGuid();
        var author = new Author
        {
            Id = id,
            Name = "Old",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-1),
            UpdatedAt = DateTimeOffset.UtcNow.AddDays(-1),
        };
        _authors.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(author);
        _authors.NameExistsAsync("Nový Autor", id, Arg.Any<CancellationToken>()).Returns(false);

        var dto = await _sut.UpdateAsync(id, new UpdateAuthorRequest
        {
            Name = "  Nový Autor  ",
            Nationality = " SK ",
            IsActive = true,
        });

        author.Name.Should().Be("Nový Autor");
        author.Nationality.Should().Be("SK");
        dto.Name.Should().Be("Nový Autor");
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _events.Events.Should().ContainSingle(e => e is AuthorUpdatedEvent);
    }

    [Fact]
    public async Task DeleteAsync_removes_author_and_publishes_event()
    {
        var id = Guid.NewGuid();
        _authors.GetTrackedByIdAsync(id, Arg.Any<CancellationToken>()).Returns(new Author
        {
            Id = id,
            Name = "Mazateľ",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });

        await _sut.DeleteAsync(id);

        _authors.Received(1).Remove(Arg.Is<Author>(a => a.Id == id));
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _events.Events.Should().ContainSingle(e => e is AuthorDeletedEvent);
    }

    private sealed class RecordingEventPublisher : IIntegrationEventPublisher
    {
        public List<object> Events { get; } = [];

        public Task PublishAsync<TEvent>(TEvent integrationEvent, CancellationToken cancellationToken = default)
            where TEvent : IntegrationEvent
        {
            Events.Add(integrationEvent!);
            return Task.CompletedTask;
        }
    }
}
