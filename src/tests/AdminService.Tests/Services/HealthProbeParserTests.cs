using AdminService.Services;
using FluentAssertions;

namespace AdminService.Tests.Services;

public class HealthProbeParserTests
{
    [Theory]
    [InlineData("Healthy", "Healthy")]
    [InlineData("  degraded  ", "Degraded")]
    [InlineData("""{"status":"Healthy"}""", "Healthy")]
    [InlineData("""{"status":"Degraded"}""", "Degraded")]
    [InlineData("""{"status":"Unhealthy"}""", "Unhealthy")]
    public void ParseStatus_reads_plain_and_json(string body, string expected)
        => HealthProbeParser.ParseStatus(body).Should().Be(expected);

    [Fact]
    public void Classify_marks_timeout_as_unreachable()
        => HealthProbeParser.Classify(null, null, unreachable: true).Should().Be("Unreachable");

    [Fact]
    public void Classify_keeps_degraded_on_http_200()
        => HealthProbeParser.Classify(200, """{"status":"Degraded"}""", unreachable: false)
            .Should().Be("Degraded");

    [Fact]
    public void Classify_uses_http_code_when_success_body_arrives_on_error()
        => HealthProbeParser.Classify(503, "Healthy", unreachable: false).Should().Be("HTTP 503");

    [Fact]
    public void ParseMetrics_reads_uptime_http_and_gauges()
    {
        const string json = """
            {"service":"BookService","uptimeSeconds":1482,"process":{"workingSetBytes":134823936,"threadCount":39},"http":{"total":204,"status5xx":1,"avgDurationMs":42.55},"gauges":{"outbox_pending":2}}
            """;

        var metrics = HealthProbeParser.ParseMetrics(json);
        metrics.Should().NotBeNull();
        metrics!.Value.UptimeSeconds.Should().Be(1482);
        metrics.Value.WorkingSetBytes.Should().Be(134823936);
        metrics.Value.ThreadCount.Should().Be(39);
        metrics.Value.HttpTotal.Should().Be(204);
        metrics.Value.Http5xx.Should().Be(1);
        metrics.Value.HttpAvgDurationMs.Should().BeApproximately(42.55, 0.001);
        metrics.Value.Gauges.Should().ContainKey("outbox_pending").WhoseValue.Should().Be(2);
    }

    [Fact]
    public void DetailFrom_skips_plain_healthy_body()
        => HealthProbeParser.DetailFrom("Healthy", "Healthy").Should().BeNull();
}
