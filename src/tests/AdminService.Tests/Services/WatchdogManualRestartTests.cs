using AdminService.Services;
using FluentAssertions;

namespace AdminService.Tests.Services;

public class WatchdogManualRestartTests
{
    [Fact]
    public void Build_links_health_tools_with_restart_query()
    {
        var (url, label, command) = WatchdogManualRestart.Build(
            "https://kniznica.spst.sk",
            ["gateway", "book", "book"]);

        url.Should().Be(
            "https://kniznica.spst.sk/admin#/tools/health?restart=book%2Cgateway");
        label.Should().Be("book, gateway");
        command.Should().Be("./scripts/restart-services.py book gateway");
    }
}