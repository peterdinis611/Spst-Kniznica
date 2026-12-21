using BookService.Models;

namespace BookService.Interfaces;

public interface IBookRequest
{
    string Title { get; }
    string? Subtitle { get; }
    Guid AuthorId { get; }
    string? Publisher { get; }
    string? Isbn { get; }
    int? PublishedYear { get; }
    string? Language { get; }
    Guid? CategoryId { get; }
    string? Description { get; }
    string? CoverUrl { get; }
    int? PageCount { get; }
    BookFormat Format { get; }
    string? ShelfLocation { get; }
    bool IsTextbook { get; }
    int TotalCopies { get; }
    int AvailableCopies { get; }
}
