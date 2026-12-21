namespace SpstKniznica.Caching;

public class CacheOptions
{
    public const string SectionName = "Cache";

    public bool Enabled { get; set; } = true;
    public string ConnectionString { get; set; } = "localhost:6379";
    public string InstanceName { get; set; } = "spst:";
    public int DefaultTtlSeconds { get; set; } = 300;

    /// <summary>
    /// When <see cref="Enabled"/> and Redis cannot connect, refuse to start instead of
    /// falling back to per-process memory (avoids split-brain across instances).
    /// Recommended true outside Development.
    /// </summary>
    public bool RequireRedis { get; set; }

    /// <summary>
    /// Allow in-process MemoryAppCache when Redis is down even if <see cref="RequireRedis"/> is true.
    /// Single-host emergency only.
    /// </summary>
    public bool AllowMemoryFallback { get; set; }

    /// <summary>Default SCAN/list page size for admin key listing.</summary>
    public int ListKeysLimit { get; set; } = 250;

    /// <summary>Hard cap for a single admin key listing.</summary>
    public int MaxListKeysLimit { get; set; } = 1000;

    /// <summary>SCAN page size used while listing or deleting keys.</summary>
    public int ScanPageSize { get; set; } = 250;

    /// <summary>Keys deleted per Redis pipeline batch.</summary>
    public int DeleteBatchSize { get; set; } = 250;

    /// <summary>Maximum keys counted for admin stats before marking the total truncated.</summary>
    public int StatsScanLimit { get; set; } = 4000;
}
