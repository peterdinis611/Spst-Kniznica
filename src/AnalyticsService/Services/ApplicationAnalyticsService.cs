using AnalyticsService.DTOs;

namespace AnalyticsService.Services;

public sealed class ApplicationAnalyticsService(
    ApplicationProbeClient probes,
    WebAnalyticsService web)
{
    public async Task<AnalyticsApplicationDto> AnalyzeAsync(int days, CancellationToken cancellationToken)
    {
        var probeTasks = ServiceTargets.All
            .Select(target => probes.ProbeAsync(target.Name, target.ConfigKey, target.Fallback, cancellationToken))
            .ToArray();
        var webTask = web.SummarizeAsync(days, cancellationToken);

        await Task.WhenAll(probeTasks.Cast<Task>().Append(webTask));

        var services = probeTasks.Select(task => task.Result).ToList();
        var summary = await webTask;

        return new AnalyticsApplicationDto
        {
            GeneratedAt = DateTimeOffset.UtcNow.ToString("O"),
            Days = summary.Days,
            HealthyCount = services.Count(x => x.Healthy),
            DegradedCount = services.Count(x => x.Degraded),
            UnhealthyCount = services.Count(x => !x.Healthy && !x.Degraded),
            HttpTotal = services.Sum(x => x.HttpTotal ?? 0),
            Http5xx = services.Sum(x => x.Http5xx ?? 0),
            Services = services,
            Web = summary,
        };
    }
}
