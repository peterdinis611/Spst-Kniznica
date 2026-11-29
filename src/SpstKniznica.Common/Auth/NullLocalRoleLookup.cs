namespace SpstKniznica.Common.Auth;

public sealed class NullLocalRoleLookup : ILocalRoleLookup
{
    public static NullLocalRoleLookup Instance { get; } = new();

    public Task<IReadOnlyList<string>> GetRolesAsync(
        string objectId,
        CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<string>>([]);
}
