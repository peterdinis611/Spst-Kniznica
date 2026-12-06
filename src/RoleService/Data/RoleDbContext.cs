using Microsoft.EntityFrameworkCore;
using RoleService.Models;

namespace RoleService.Data;

public sealed class RoleDbContext(DbContextOptions<RoleDbContext> options) : DbContext(options)
{
    public DbSet<UserRoleAssignment> Assignments => Set<UserRoleAssignment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var assignment = modelBuilder.Entity<UserRoleAssignment>();
        assignment.ToTable("user_role_assignments");
        assignment.HasKey(x => x.Id);
        assignment.Property(x => x.ObjectId).HasMaxLength(64).IsRequired();
        assignment.Property(x => x.Role).HasMaxLength(64).IsRequired();
        assignment.Property(x => x.DisplayName).HasMaxLength(200);
        assignment.Property(x => x.Email).HasMaxLength(320);
        assignment.Property(x => x.ClassName).HasMaxLength(64);
        assignment.Property(x => x.AssignedByObjectId).HasMaxLength(64).IsRequired();
        assignment.HasIndex(x => new { x.ObjectId, x.Role }).IsUnique();
        assignment.HasIndex(x => x.ObjectId);
        assignment.HasIndex(x => x.Role);
        assignment.HasIndex(x => x.Email);
    }
}
