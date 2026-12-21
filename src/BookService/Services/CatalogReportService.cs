using BookService.Data;
using BookService.DTOs;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.Text;

namespace BookService.Services;

public sealed class CatalogReportService(BookDbContext db)
{
    public async Task<CatalogOpsReportDto> GetAsync(CancellationToken cancellationToken = default)
    {
        var books = await db.Books.AsNoTracking().ToListAsync(cancellationToken);
        var duplicates = books
            .GroupBy(b => $"{TextFold.Fold(b.Title)}|{TextFold.Fold(b.Author)}")
            .Where(g => g.Count() > 1)
            .Select(g =>
            {
                var first = g.First();
                return new DuplicateTitleGroupDto
                {
                    Title = first.Title,
                    Author = first.Author,
                    Count = g.Count(),
                    Books = g.Select(b => new DuplicateTitleBookDto
                    {
                        Id = b.Id,
                        Isbn = b.Isbn,
                        TotalCopies = b.TotalCopies,
                        IsTextbook = b.IsTextbook,
                    }).ToList(),
                };
            })
            .OrderByDescending(g => g.Count)
            .ThenBy(g => g.Title)
            .Take(80)
            .ToList();

        var textbooks = books
            .Where(b => b.IsTextbook)
            .OrderBy(b => b.Title)
            .Select(b => new TextbookFundItemDto
            {
                Id = b.Id,
                Title = b.Title,
                Author = b.Author,
                Isbn = b.Isbn,
                TotalCopies = b.TotalCopies,
                AvailableCopies = b.AvailableCopies,
                ShelfLocation = b.ShelfLocation,
            })
            .ToList();

        return new CatalogOpsReportDto
        {
            DuplicateGroupCount = duplicates.Count,
            TextbookCount = textbooks.Count,
            TextbookCopies = textbooks.Sum(t => t.TotalCopies),
            Duplicates = duplicates,
            Textbooks = textbooks,
        };
    }
}
