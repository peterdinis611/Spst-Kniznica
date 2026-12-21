using System.Collections.Concurrent;

namespace SpstKniznica.Caching;

/// <summary>
/// Coalesce concurrent cache fills for the same key inside one process.
/// Factory work is detached from the first caller's cancellation so waiters are not aborted together.
/// </summary>
internal static class CacheSingleFlight
{
    private static readonly ConcurrentDictionary<string, Lazy<Task<object?>>> Inflight =
        new(StringComparer.Ordinal);

    public static async Task<T> RunAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        CancellationToken cancellationToken)
    {
        var lazy = Inflight.GetOrAdd(
            key,
            static (_, state) => new Lazy<Task<object?>>(
                () => InvokeAsync(state, CancellationToken.None),
                LazyThreadSafetyMode.ExecutionAndPublication),
            factory);

        _ = lazy.Value.ContinueWith(
            _ => Inflight.TryRemove(new KeyValuePair<string, Lazy<Task<object?>>>(key, lazy)),
            CancellationToken.None,
            TaskContinuationOptions.ExecuteSynchronously,
            TaskScheduler.Default);

        try
        {
            var result = await lazy.Value.WaitAsync(cancellationToken).ConfigureAwait(false);
            return (T)result!;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
    }

    private static async Task<object?> InvokeAsync<T>(
        Func<CancellationToken, Task<T>> factory,
        CancellationToken cancellationToken)
    {
        var value = await factory(cancellationToken).ConfigureAwait(false);
        return value;
    }
}
