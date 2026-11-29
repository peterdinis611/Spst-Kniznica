namespace RoleService.DTOs;

public sealed class UserAssignmentDto
{
    public string ObjectId { get; init; } = string.Empty;
    public string? DisplayName { get; init; }
    public string? Email { get; init; }
    public IReadOnlyList<string> Roles { get; init; } = [];
    public DateTimeOffset? UpdatedAtUtc { get; init; }
}

public sealed class ReplaceAssignmentsRequest
{
    public IReadOnlyList<string> Roles { get; init; } = [];
    public string? DisplayName { get; init; }
    public string? Email { get; init; }
}
