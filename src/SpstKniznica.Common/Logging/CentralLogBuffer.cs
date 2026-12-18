using System.Collections.Concurrent;
using Microsoft.Extensions.Options;

namespace SpstKniznica.Common.Logging;

public sealed class CentralLogBuffer(IOptions<CentralLogOptions> options)
{
    private readonly ConcurrentQueue<CentralLogEvent> _queue = new();

    public void Enqueue(CentralLogEvent entry)
    {
        var max = Math.Clamp(options.Value.MaxQueueSize, 1, 50_000);
        if (_queue.Count >= max)
        {
            // Drop oldest when saturated to protect process memory.
            _queue.TryDequeue(out _);
        }

        _queue.Enqueue(entry);
    }

    public List<CentralLogEvent> Drain(int max)
    {
        var take = Math.Clamp(max, 1, 200);
        var batch = new List<CentralLogEvent>(take);
        while (batch.Count < take && _queue.TryDequeue(out var item))
        {
            batch.Add(item);
        }

        return batch;
    }

    public int Count => _queue.Count;
}
