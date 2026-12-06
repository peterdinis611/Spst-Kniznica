namespace RoleService.Models;

public sealed class UserRoleAssignment
{
    public Guid Id { get; set; }

    /// <summary>Entra object id (oid).</summary>
    public string ObjectId { get; set; } = string.Empty;

    /// <summary>One of <see cref="SpstKniznica.Common.Auth.AppRoles"/>.</summary>
    public string Role { get; set; } = string.Empty;

    public string? DisplayName { get; set; }

    public string? Email { get; set; }

    /// <summary>Optional school class (Teacher filtering).</summary>
    public string? ClassName { get; set; }

    public string AssignedByObjectId { get; set; } = string.Empty;

    public DateTimeOffset AssignedAtUtc { get; set; }
}
