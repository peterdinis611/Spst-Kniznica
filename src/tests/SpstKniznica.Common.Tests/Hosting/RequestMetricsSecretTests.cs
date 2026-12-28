using FluentAssertions;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Tests.Hosting;

public class RequestMetricsSecretTests
{
    [Fact]
    public void Accepts_the_expected_metrics_key()
    {
        RequestMetricsExtensions.SecretEquals("metrics-key-value-32chars!!", "metrics-key-value-32chars!!")
            .Should().BeTrue();
    }

    [Fact]
    public void Rejects_a_wrong_or_truncated_metrics_key()
    {
        RequestMetricsExtensions.SecretEquals("metrics-key-value-32chars!!", "metrics-key-value-32chars!?")
            .Should().BeFalse();
        RequestMetricsExtensions.SecretEquals("short", "metrics-key-value-32chars!!")
            .Should().BeFalse();
        RequestMetricsExtensions.SecretEquals(null, "metrics-key-value-32chars!!")
            .Should().BeFalse();
    }
}
