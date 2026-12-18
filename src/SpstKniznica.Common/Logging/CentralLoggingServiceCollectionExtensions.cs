using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Logging;

public static class CentralLoggingServiceCollectionExtensions
{
    /// <summary>
    /// Buffer + background flush of Serilog Warning+ events to LogService.
    /// Pair with <see cref="SerilogHostingExtensions.UseSpstSerilog"/> which attaches the sink.
    /// </summary>
    public static IServiceCollection AddSpstCentralLogging(
        this IServiceCollection services,
        IConfiguration configuration,
        string sourceService)
    {
        services.Configure<CentralLogOptions>(configuration.GetSection(CentralLogOptions.SectionName));
        var enabled = configuration.GetValue($"{CentralLogOptions.SectionName}:Enabled", true);
        if (!enabled)
        {
            return services;
        }

        services.AddSingleton(new CentralLogSource(sourceService));
        services.AddSingleton<CentralLogBuffer>();
        services.AddHttpClient<CentralLogHttpClient>()
            .AddSpstResilienceTight();
        services.AddHostedService<CentralLogFlushHostedService>();
        return services;
    }
}

/// <summary>Carries the emitting service name into the Serilog sink.</summary>
public sealed class CentralLogSource(string name)
{
    public string Name { get; } = name;
}
