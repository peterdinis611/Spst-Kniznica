using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Serilog.Core;
using Serilog.Events;

namespace SpstKniznica.Common.Logging;

/// <summary>
/// Serilog sink that enqueues events into <see cref="CentralLogBuffer"/> for batched HTTP shipping.
/// No-ops when the buffer is not registered (LogService itself / disabled services).
/// </summary>
public sealed class SpstCentralLogSink(IServiceProvider services, string sourceService) : ILogEventSink
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private readonly object _gate = new();
    private CentralLogBuffer? _buffer;
    private LogEventLevel _minimum = LogEventLevel.Warning;
    private bool _resolved;

    public void Emit(LogEvent logEvent)
    {
        EnsureResolved();
        if (_buffer is null || logEvent.Level < _minimum)
        {
            return;
        }

        // Avoid feedback loops from the flusher / HTTP client.
        var category = logEvent.Properties.TryGetValue("SourceContext", out var ctx)
            ? ctx.ToString().Trim('"')
            : null;
        if (category is not null &&
            (category.Contains("CentralLog", StringComparison.OrdinalIgnoreCase)
             || category.Contains("SpstCentralLogSink", StringComparison.OrdinalIgnoreCase)))
        {
            return;
        }

        string? traceId = null;
        if (logEvent.Properties.TryGetValue("TraceId", out var traceProp))
        {
            traceId = traceProp.ToString().Trim('"');
        }

        var props = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in logEvent.Properties)
        {
            if (pair.Key is "SourceContext" or "TraceId" or "Application" or "Module")
            {
                continue;
            }

            props[pair.Key] = pair.Value.ToString().Trim('"');
        }

        _buffer.Enqueue(new CentralLogEvent
        {
            OccurredAt = logEvent.Timestamp.ToUniversalTime(),
            Level = logEvent.Level.ToString(),
            Message = logEvent.RenderMessage(),
            SourceService = sourceService,
            Category = category,
            TraceId = string.IsNullOrWhiteSpace(traceId) ? null : traceId,
            Exception = logEvent.Exception?.ToString(),
            PropertiesJson = props.Count == 0
                ? null
                : JsonSerializer.Serialize(props, JsonOptions),
        });
    }

    private void EnsureResolved()
    {
        if (_resolved)
        {
            return;
        }

        lock (_gate)
        {
            if (_resolved)
            {
                return;
            }

            try
            {
                _buffer = services.GetService<CentralLogBuffer>();
                var opts = services.GetService<Microsoft.Extensions.Options.IOptions<CentralLogOptions>>()?.Value;
                if (opts is { Enabled: true } &&
                    Enum.TryParse<LogEventLevel>(opts.MinimumLevel, ignoreCase: true, out var level))
                {
                    _minimum = level;
                }
                else if (opts is { Enabled: false })
                {
                    _buffer = null;
                }
            }
            catch
            {
                _buffer = null;
            }

            _resolved = true;
        }
    }
}
