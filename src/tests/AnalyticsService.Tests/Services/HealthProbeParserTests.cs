using AnalyticsService.Services;
using FluentAssertions;

namespace AnalyticsService.Tests.Services;

public class HealthProbeParserTests
{
    [Fact]
    public void Classify_plain_healthy()
    {
        HealthProbeParser.Classify(200, "Healthy", unreachable: false).Should().Be("Healthy");
    }

    [Fact]
    public void Classify_unreachable()
    {
        HealthProbeParser.Classify(null, null, unreachable: true).Should().Be("Unreachable");
    }

    [Fact]
    public void ParseMetrics_reads_http_and_process()
    {
        var snapshot = HealthProbeParser.ParseMetrics(
            """{"uptimeSeconds":12,"process":{"workingSetBytes":4096},"http":{"total":9,"status5xx":1,"avgDurationMs":12.5}}""");

        snapshot.Should().NotBeNull();
        snapshot!.Value.UptimeSeconds.Should().Be(12);
        snapshot.Value.WorkingSetBytes.Should().Be(4096);
        snapshot.Value.HttpTotal.Should().Be(9);
        snapshot.Value.Http5xx.Should().Be(1);
        snapshot.Value.HttpAvgDurationMs.Should().Be(12.5);
    }
}
