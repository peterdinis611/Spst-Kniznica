using AnalyticsService.Models;
using Microsoft.EntityFrameworkCore;

namespace AnalyticsService.Data;

public sealed class AnalyticsDbContext(DbContextOptions<AnalyticsDbContext> options) : DbContext(options)
{
    public DbSet<AnalyticsEvent> Events => Set<AnalyticsEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AnalyticsEvent>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Kind).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Path).HasMaxLength(240).IsRequired();
            entity.Property(x => x.Query).HasMaxLength(120);
            entity.Property(x => x.BookId).HasMaxLength(36);
            entity.Property(x => x.ReferrerHost).HasMaxLength(120);
            entity.Property(x => x.VisitorKey).HasMaxLength(64);
            entity.Property(x => x.Source).HasMaxLength(20).IsRequired();
            entity.HasIndex(x => x.OccurredAt);
            entity.HasIndex(x => x.Kind);
            entity.HasIndex(x => x.Path);
        });
    }
}
