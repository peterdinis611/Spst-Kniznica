using Microsoft.EntityFrameworkCore;
using RoleService.Data;
using RoleService.DTOs;
using RoleService.Models;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Text;

namespace RoleService.Services;

public sealed class RoleAssignmentService(RoleDbContext db) : IRoleAssignmentService
{
    private const int MaxClassNameLength = 64;

    private static readonly HashSet<string> AllowedRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        AppRoles.Reader,
        AppRoles.Librarian,
        AppRoles.Admin,
        AppRoles.Teacher,
    };

    public IReadOnlyList<string> Catalog { get; } =
    [
        AppRoles.Reader,
        AppRoles.Librarian,
        AppRoles.Admin,
        AppRoles.Teacher,
    ];

    public async Task<IReadOnlyList<UserAssignmentDto>> ListAsync(
        string? query,
        string? role,
        CancellationToken cancellationToken = default)
    {
        var q = db.Assignments.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(role))
        {
            var normalizedRole = NormalizeRole(role);
            q = q.Where(x => x.Role == normalizedRole);
        }

        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = query.Trim().ToLowerInvariant();
            q = q.Where(x =>
                x.ObjectId.ToLower().Contains(term)
                || (x.Email != null && x.Email.ToLower().Contains(term))
                || (x.DisplayName != null && x.DisplayName.ToLower().Contains(term)));
        }

        var rows = await q
            .OrderBy(x => x.ObjectId)
            .ThenBy(x => x.Role)
            .ToListAsync(cancellationToken);

        return Group(rows);
    }

    public async Task<UserAssignmentDto?> GetAsync(
        string objectId,
        CancellationToken cancellationToken = default)
    {
        var oid = NormalizeObjectId(objectId);
        var rows = await db.Assignments.AsNoTracking()
            .Where(x => x.ObjectId == oid)
            .OrderBy(x => x.Role)
            .ToListAsync(cancellationToken);

        return rows.Count == 0 ? null : Group(rows)[0];
    }

    public async Task<IReadOnlyList<string>> GetRolesAsync(
        string objectId,
        CancellationToken cancellationToken = default)
    {
        var oid = NormalizeObjectId(objectId);
        return await db.Assignments.AsNoTracking()
            .Where(x => x.ObjectId == oid)
            .Select(x => x.Role)
            .OrderBy(x => x)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<string>> GetEmailsByClassAsync(
        string className,
        CancellationToken cancellationToken = default)
    {
        var normalized = TrimOrNull(className)
            ?? throw new ArgumentException("ClassName is required.");
        if (normalized.Length > MaxClassNameLength)
        {
            throw new ArgumentException($"ClassName must be at most {MaxClassNameLength} characters.");
        }

        var lower = normalized.ToLowerInvariant();
        var emails = await db.Assignments.AsNoTracking()
            .Where(x =>
                x.Email != null
                && x.ClassName != null
                && x.ClassName.ToLower() == lower)
            .Select(x => x.Email!)
            .ToListAsync(cancellationToken);

        return emails
            .Select(StringNormalize.EmailOrNull)
            .Where(e => !string.IsNullOrWhiteSpace(e))
            .Select(e => e!)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(e => e, StringComparer.Ordinal)
            .ToArray();
    }

    public async Task<UserAssignmentDto> ReplaceAsync(
        string objectId,
        ReplaceAssignmentsRequest request,
        string assignedByObjectId,
        CancellationToken cancellationToken = default)
    {
        var oid = NormalizeObjectId(objectId);
        var by = NormalizeObjectId(assignedByObjectId);
        var roles = NormalizeRoles(request.Roles);

        var existing = await db.Assignments
            .Where(x => x.ObjectId == oid)
            .ToListAsync(cancellationToken);

        db.Assignments.RemoveRange(existing);

        var now = DateTimeOffset.UtcNow;
        var displayName = TrimOrNull(request.DisplayName) ?? existing.FirstOrDefault()?.DisplayName;
        var email = StringNormalize.EmailOrNull(request.Email)
            ?? StringNormalize.EmailOrNull(existing.FirstOrDefault()?.Email);
        // null = keep existing; empty/whitespace = clear.
        var className = request.ClassName is null
            ? existing.Select(x => x.ClassName).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x))
            : TrimOrNull(request.ClassName);
        if (className is { Length: > MaxClassNameLength })
        {
            throw new ArgumentException($"ClassName must be at most {MaxClassNameLength} characters.");
        }

        foreach (var role in roles)
        {
            db.Assignments.Add(new UserRoleAssignment
            {
                Id = Guid.NewGuid(),
                ObjectId = oid,
                Role = role,
                DisplayName = displayName,
                Email = email,
                ClassName = className,
                AssignedByObjectId = by,
                AssignedAtUtc = now,
            });
        }

        // Keep display metadata even when clearing all roles (empty replace).
        if (roles.Count == 0 && (displayName is not null || email is not null))
        {
            // no-op: empty set means no rows
        }

        await db.SaveChangesAsync(cancellationToken);

        return new UserAssignmentDto
        {
            ObjectId = oid,
            DisplayName = displayName,
            Email = email,
            ClassName = className,
            Roles = roles,
            UpdatedAtUtc = roles.Count == 0 ? null : now,
        };
    }

    public async Task<bool> DeleteRoleAsync(
        string objectId,
        string role,
        CancellationToken cancellationToken = default)
    {
        var oid = NormalizeObjectId(objectId);
        var normalizedRole = NormalizeRole(role);
        var row = await db.Assignments
            .FirstOrDefaultAsync(x => x.ObjectId == oid && x.Role == normalizedRole, cancellationToken);

        if (row is null)
        {
            return false;
        }

        db.Assignments.Remove(row);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static IReadOnlyList<UserAssignmentDto> Group(IReadOnlyList<UserRoleAssignment> rows)
        => rows
            .GroupBy(x => x.ObjectId, StringComparer.OrdinalIgnoreCase)
            .Select(g =>
            {
                var ordered = g.OrderBy(x => x.Role, StringComparer.OrdinalIgnoreCase).ToList();
                return new UserAssignmentDto
                {
                    ObjectId = g.Key,
                    DisplayName = ordered.Select(x => x.DisplayName).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)),
                    Email = ordered.Select(x => x.Email).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)),
                    ClassName = ordered.Select(x => x.ClassName).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)),
                    Roles = ordered.Select(x => x.Role).Distinct(StringComparer.OrdinalIgnoreCase).ToArray(),
                    UpdatedAtUtc = ordered.Max(x => x.AssignedAtUtc),
                };
            })
            .OrderBy(x => x.ObjectId, StringComparer.OrdinalIgnoreCase)
            .ToArray();

    private static string NormalizeObjectId(string objectId)
    {
        if (string.IsNullOrWhiteSpace(objectId))
        {
            throw new ArgumentException("ObjectId is required.");
        }

        return objectId.Trim();
    }

    private static string NormalizeRole(string role)
    {
        if (string.IsNullOrWhiteSpace(role))
        {
            throw new ArgumentException("Role is required.");
        }

        var trimmed = role.Trim();
        var match = AllowedRoles.FirstOrDefault(r => r.Equals(trimmed, StringComparison.OrdinalIgnoreCase));
        if (match is null)
        {
            throw new ArgumentException(
                $"Unknown role '{trimmed}'. Allowed: {string.Join(", ", AllowedRoles.OrderBy(x => x))}.");
        }

        return match;
    }

    private static IReadOnlyList<string> NormalizeRoles(IReadOnlyList<string>? roles)
    {
        if (roles is null || roles.Count == 0)
        {
            return [];
        }

        return roles
            .Select(NormalizeRole)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static string? TrimOrNull(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
