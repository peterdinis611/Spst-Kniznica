using CategoryService.Models;
using Microsoft.EntityFrameworkCore;
using SpstKniznica.Common.FakeData;

namespace CategoryService.Data;

public static class CategoryBogusExpand
{
    public static async Task EnsureExpandedAsync(
        CategoryDbContext db,
        DemoDataOptions options,
        CancellationToken cancellationToken = default)
    {
        if (!options.ShouldExpandCategories)
        {
            return;
        }

        var target = options.ClampExtra(options.ExtraCategories);
        var current = await db.Categories.CountAsync(cancellationToken);
        if (current >= target)
        {
            return;
        }

        var factory = new LibraryBogusFactory(options.BogusSeed + 17);
        var now = DateTimeOffset.UtcNow;
        var toAdd = target - current;
        var batch = new List<Category>(Math.Min(toAdd, 80));
        var known = (await db.Categories.AsNoTracking().Select(c => c.Id).ToListAsync(cancellationToken))
            .ToHashSet();

        for (var i = 0; i < toAdd; i++)
        {
            var id = DemoDataGuids.For("category", $"expand-{current + i}");
            if (!known.Add(id))
            {
                continue;
            }

            batch.Add(new Category
            {
                Id = id,
                Name = factory.CategoryName(),
                Description = factory.CategoryDescription(),
                Color = factory.CategoryColor(),
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now,
            });

            if (batch.Count >= 80)
            {
                db.Categories.AddRange(batch);
                await db.SaveChangesAsync(cancellationToken);
                db.ChangeTracker.Clear();
                batch.Clear();
            }
        }

        if (batch.Count > 0)
        {
            db.Categories.AddRange(batch);
            await db.SaveChangesAsync(cancellationToken);
        }

        Console.WriteLine(
            "[CategoryBogus] Total categories: {0} (target {1}).",
            await db.Categories.CountAsync(cancellationToken),
            target);
    }
}