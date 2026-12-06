namespace BookingService.Interfaces;

public interface IRoleDirectory
{
    Task<string?> GetClassNameAsync(string objectId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> GetEmailsByClassAsync(
        string className,
        CancellationToken cancellationToken = default);
}
