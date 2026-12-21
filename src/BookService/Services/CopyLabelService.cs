using BookService.Data;
using BookService.DTOs;
using Microsoft.EntityFrameworkCore;

namespace BookService.Services;

public sealed class CopyLabelService(BookDbContext db)
{
    public async Task<IReadOnlyList<CopyLabelDto>> ListAsync(
        Guid? bookId,
        CancellationToken cancellationToken = default)
    {
        var query = db.BookCopies.AsNoTracking().Include(c => c.Book).AsQueryable();
        if (bookId is { } id && id != Guid.Empty)
        {
            query = query.Where(c => c.BookId == id);
        }

        var rows = await query.ToListAsync(cancellationToken);
        return rows
            .OrderBy(c => c.Book.Title)
            .ThenBy(c => c.InventoryNumber)
            .Take(2000)
            .Select(c => new CopyLabelDto
            {
                CopyId = c.Id,
                BookId = c.BookId,
                Title = c.Book.Title,
                Author = c.Book.Author,
                InventoryNumber = c.InventoryNumber,
                Barcode = c.Barcode,
                ShelfLocation = c.ShelfLocation ?? c.Book.ShelfLocation,
            })
            .ToList();
    }
}
