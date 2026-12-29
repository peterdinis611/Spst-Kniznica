using BookService.DTOs;
using BookService.Models;
using SpstKniznica.Common.Pagination;

namespace BookService.Interfaces;

public interface IBookRepository
{
    Task<PagedResult<BookListItemDto>> FindAsync(BookQueryFilter filter, CancellationToken cancellationToken = default);
    Task<CursorPage<BookListItemDto>> FindByCursorAsync(BookCursorFilter filter, CancellationToken cancellationToken = default);
    Task<Book?> GetByIdAsync(Guid id, bool includeCopies = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Book>> GetByIdsAsync(
        IReadOnlyList<Guid> ids,
        bool includeCopies = false,
        CancellationToken cancellationToken = default);
    Task AddAsync(Book book, CancellationToken cancellationToken = default);
    void Update(Book book);
    void Remove(Book book);
    Task AddRangeAsync(IEnumerable<Book> books, CancellationToken cancellationToken = default);
    Task<bool> IsbnExistsAsync(string isbn, Guid? excludeId = null, CancellationToken cancellationToken = default);
    Task<IReadOnlySet<string>> FindExistingIsbnsAsync(
        IReadOnlyCollection<string> isbns,
        CancellationToken cancellationToken = default);
    Task<bool> InventoryNumberExistsAsync(string inventoryNumber, CancellationToken cancellationToken = default);
    Task<bool> BarcodeExistsAsync(string barcode, CancellationToken cancellationToken = default);
    Task<BookCopy?> FindCopyByCodeAsync(string code, CancellationToken cancellationToken = default);
    Task<BookCopy?> FindCopyByIdAsync(Guid copyId, CancellationToken cancellationToken = default);
}
