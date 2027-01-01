using AuthorService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.FakeData;

namespace AuthorService.Data;

public static class AuthorBogusExpand
{
    public static async Task EnsureExpandedAsync(
        AuthorDbContext db,
        DemoDataOptions options,
        CancellationToken cancellationToken = default)
    {
        if (!options.ShouldExpandAuthors)
        {
            return;
        }

        var target = options.ClampExtra(options.ExtraAuthors);
        var current = await db.Authors.CountAsync(cancellationToken);
        if (current >= target)
        {
            return;
        }

        var factory = new LibraryBogusFactory(options.BogusSeed);
        var now = DateTimeOffset.UtcNow;
        var toAdd = target - current;
        var batch = new List<Author>(Math.Min(toAdd, 80));
        var existing = await db.Authors.AsNoTracking().Select(a => a.Id).ToListAsync(cancellationToken);
        var known = existing.ToHashSet();

        for (var i = 0; i < toAdd; i++)
        {
            var id = DemoDataGuids.For("author", $"expand-{current + i}");
            if (!known.Add(id))
            {
                continue;
            }

            batch.Add(new Author
            {
                Id = id,
                Name = factory.AuthorName(),
                Biography = factory.AuthorBiography(),
                Nationality = factory.AuthorNationality(),
                BirthYear = factory.AuthorBirthYear(),
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now,
            });

            if (batch.Count >= 80)
            {
                db.Authors.AddRange(batch);
                await db.SaveChangesAsync(cancellationToken);
                db.ChangeTracker.Clear();
                batch.Clear();
            }
        }

        if (batch.Count > 0)
        {
            db.Authors.AddRange(batch);
            await db.SaveChangesAsync(cancellationToken);
        }

        Console.WriteLine(
            "[AuthorBogus] Total authors: {0} (target {1}).",
            await db.Authors.CountAsync(cancellationToken),
            target);
    }
}