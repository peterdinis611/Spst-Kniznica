namespace SpstKniznica.Common.Auth;

/// <summary>
/// Resolves locally assigned app roles for an Entra object id (RoleService).
/// </summary>
public interface ILocalRoleLookup
{
    Task<IReadOnlyList<string>> GetRolesAsync(
        string objectId,
        CancellationToken cancellationToken = default);
}
