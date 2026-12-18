using LogService.Models;
using Microsoft.EntityFrameworkCore;

namespace LogService.Data;

public sealed class LogDbContext(DbContextOptions<LogDbContext> options) : DbContext(options)
{
    public DbSet<ApplicationLog> Logs => Set<ApplicationLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ApplicationLog>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Level).HasMaxLength(32).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(4000).IsRequired();
            entity.Property(x => x.SourceService).HasMaxLength(80);
            entity.Property(x => x.Category).HasMaxLength(256);
            entity.Property(x => x.TraceId).HasMaxLength(128);
            entity.Property(x => x.Exception).HasMaxLength(8000);
            entity.Property(x => x.PropertiesJson).HasMaxLength(4000);
            entity.HasIndex(x => x.OccurredAt);
            entity.HasIndex(x => x.Level);
            entity.HasIndex(x => x.SourceService);
            entity.HasIndex(x => x.TraceId);
        });
    }
}
