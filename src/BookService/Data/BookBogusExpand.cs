using BookService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.FakeData;
using SpstKniznica.Common.Seed;

namespace BookService.Data;

public static class BookBogusExpand
{
    public static async Task EnsureExpandedAsync(
        BookDbContext db,
        DemoDataOptions options,
        CancellationToken cancellationToken = default)
    {
        if (!options.ShouldExpandBooks)
        {
            return;
        }

        var target = options.ClampExtra(options.ExtraBooks);
        var current = await db.Books.CountAsync(cancellationToken);
        if (current >= target)
        {
            return;
        }

        var authorPool = await ResolveAuthorPoolAsync(db, cancellationToken);
        var categoryPool = await ResolveCategoryPoolAsync(db, cancellationToken);
        if (authorPool.Count == 0 || categoryPool.Count == 0)
        {
            Console.WriteLine("[BookBogus] Skipped — no author/category ids on existing books.");
            return;
        }

        var factory = new LibraryBogusFactory(options.BogusSeed + 31);
        var now = DateTimeOffset.UtcNow;
        var toAdd = target - current;
        var known = (await db.Books.AsNoTracking().Select(b => b.Id).ToListAsync(cancellationToken)).ToHashSet();

        for (var i = 0; i < toAdd; i++)
        {
            var id = DemoDataGuids.For("book", $"expand-{current + i}");
            if (!known.Add(id))
            {
                continue;
            }

            var authorId = authorPool[i % authorPool.Count];
            var categoryId = categoryPool[i % categoryPool.Count];
            var authorName = factory.AuthorName();
            var categoryName = factory.CategoryName();
            var book = new Book
            {
                Id = id,
                Title = factory.BookTitle(),
                Subtitle = factory.BookSubtitle(),
                AuthorId = authorId,
                Author = authorName,
                CategoryId = categoryId,
                CategoryName = categoryName,
                Publisher = factory.Publisher(),
                Isbn = factory.Isbn13(),
                PublishedYear = factory.PublishedYear(),
                Language = "sk",
                Description = factory.BookDescription(),
                PageCount = factory.PageCount(),
                ShelfLocation = factory.ShelfCode(),
                Format = BookFormat.Paperback,
                CreatedAt = now,
                UpdatedAt = now,
            };

            var shortId = id.ToString("N")[^8..].ToUpperInvariant();
            for (var copyIndex = 1; copyIndex <= 2; copyIndex++)
            {
                book.Copies.Add(new BookCopy
                {
                    Id = CreateCopyId(id, copyIndex),
                    BookId = id,
                    InventoryNumber = $"INV-{shortId}-{copyIndex:D2}",
                    Barcode = $"BC{shortId}{copyIndex:D2}",
                    Status = BookCopyStatus.Available,
                    ShelfLocation = book.ShelfLocation,
                    CreatedAt = now,
                    UpdatedAt = now,
                });
            }

            book.RecalculateCopyCounts();
            db.Books.Add(book);

            if ((i + 1) % 40 == 0)
            {
                await db.SaveChangesAsync(cancellationToken);
                db.ChangeTracker.Clear();
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        Console.WriteLine(
            "[BookBogus] Total books: {0} (target {1}).",
            await db.Books.CountAsync(cancellationToken),
            target);
    }

    private static async Task<List<Guid>> ResolveAuthorPoolAsync(
        BookDbContext db,
        CancellationToken cancellationToken)
    {
        var fromDb = await db.Books.AsNoTracking()
            .Where(b => b.AuthorId != null)
            .Select(b => b.AuthorId!.Value)
            .Distinct()
            .ToListAsync(cancellationToken);
        if (fromDb.Count > 0)
        {
            return fromDb;
        }

        return LibrarySeedCatalog.AuthorIds().ToList();
    }

    private static async Task<List<Guid>> ResolveCategoryPoolAsync(
        BookDbContext db,
        CancellationToken cancellationToken)
    {
        var fromDb = await db.Books.AsNoTracking()
            .Where(b => b.CategoryId != null)
            .Select(b => b.CategoryId!.Value)
            .Distinct()
            .ToListAsync(cancellationToken);
        if (fromDb.Count > 0)
        {
            return fromDb;
        }

        return LibrarySeedCatalog.CategoryIds().ToList();
    }

    private static Guid CreateCopyId(Guid bookId, int index)
    {
        var bytes = bookId.ToByteArray();
        unchecked
        {
            var mix = (uint)(index * unchecked((int)0x9E3779B9));
            bytes[0] ^= (byte)mix;
            bytes[1] ^= (byte)(mix >> 8);
            bytes[2] ^= (byte)(mix >> 16);
            bytes[3] ^= (byte)(mix >> 24);
            bytes[8] ^= (byte)(0xC0 ^ index);
            bytes[9] ^= (byte)(0xFF ^ (index << 2));
        }

        return new Guid(bytes);
    }
}