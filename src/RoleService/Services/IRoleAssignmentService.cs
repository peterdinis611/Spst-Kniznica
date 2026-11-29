using RoleService.DTOs;

namespace RoleService.Services;

public interface IRoleAssignmentService
{
    IReadOnlyList<string> Catalog { get; }

    Task<IReadOnlyList<UserAssignmentDto>> ListAsync(
        string? query,
        string? role,
        CancellationToken cancellationToken = default);

    Task<UserAssignmentDto?> GetAsync(string objectId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> GetRolesAsync(string objectId, CancellationToken cancellationToken = default);

    Task<UserAssignmentDto> ReplaceAsync(
        string objectId,
        ReplaceAssignmentsRequest request,
        string assignedByObjectId,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteRoleAsync(
        string objectId,
        string role,
        CancellationToken cancellationToken = default);
}
