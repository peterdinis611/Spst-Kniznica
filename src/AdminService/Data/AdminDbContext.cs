using AdminService.Models;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Data;

public sealed class AdminDbContext(DbContextOptions<AdminDbContext> options) : DbContext(options)
{
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<AlertNotifyState> AlertNotifyStates => Set<AlertNotifyState>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<FrontendAnalyticsEvent> FrontendAnalyticsEvents => Set<FrontendAnalyticsEvent>();
    public DbSet<SiteAppearance> SiteAppearances => Set<SiteAppearance>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AlertNotifyState>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Fingerprint).HasMaxLength(64).IsRequired();
            entity.Property(x => x.SnapshotJson).IsRequired();
            entity.Property(x => x.LastReason).HasMaxLength(400);
            entity.Property(x => x.LastRecipient).HasMaxLength(640);
            entity.Property(x => x.LastError).HasMaxLength(500);
            entity.Property(x => x.LastStatus).HasMaxLength(32).IsRequired();
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Action).HasMaxLength(120).IsRequired();
            entity.Property(x => x.EntityType).HasMaxLength(80).IsRequired();
            entity.Property(x => x.EntityId).HasMaxLength(200).IsRequired();
            entity.Property(x => x.ActorIdHash).HasMaxLength(128);
            entity.Property(x => x.ActorEmail).HasMaxLength(256);
            entity.Property(x => x.ActorName).HasMaxLength(200);
            entity.Property(x => x.Roles).HasMaxLength(256);
            entity.Property(x => x.SourceService).HasMaxLength(80);
            entity.Property(x => x.DetailsJson).HasMaxLength(4000);
            entity.HasIndex(x => x.OccurredAt);
            entity.HasIndex(x => x.Action);
            entity.HasIndex(x => x.EntityType);
            entity.HasIndex(x => x.ActorEmail);
            entity.HasIndex(x => x.SourceService);
        });

        modelBuilder.Entity<SupportTicket>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Code).HasMaxLength(16).IsRequired();
            entity.Property(x => x.Kind).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Subject).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(2000).IsRequired();
            entity.Property(x => x.PagePath).HasMaxLength(240);
            entity.Property(x => x.ReporterName).HasMaxLength(120).IsRequired();
            entity.Property(x => x.ReporterEmail).HasMaxLength(320).IsRequired();
            entity.Property(x => x.ReporterUserId).HasMaxLength(80);
            entity.Property(x => x.Source).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(20).IsRequired();
            entity.Property(x => x.StaffNote).HasMaxLength(1000);
            entity.Property(x => x.NotifyStatus).HasMaxLength(20).IsRequired();
            entity.Property(x => x.NotifyError).HasMaxLength(500);
            entity.HasIndex(x => x.Code).IsUnique();
            entity.HasIndex(x => x.Status);
            entity.HasIndex(x => x.CreatedAt);
        });

        modelBuilder.Entity<FrontendAnalyticsEvent>(entity =>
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

        modelBuilder.Entity<SiteAppearance>(entity =>
        {
            entity.HasKey(x => x.Id);
        });
    }
}
