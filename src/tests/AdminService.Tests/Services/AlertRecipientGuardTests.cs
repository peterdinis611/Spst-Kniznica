using AdminService.Services;
using FluentAssertions;

namespace AdminService.Tests.Services;

public class AlertRecipientGuardTests
{
    [Fact]
    public void Drops_recipients_outside_the_allowlist()
    {
        var kept = AlertRecipientGuard.Filter(
            ["admin@spst.sk", "ops@evil.example"],
            ["spst.sk"],
            requireAllowlist: true);

        kept.Should().Equal("admin@spst.sk");
    }

    [Fact]
    public void Returns_empty_when_allowlist_is_required_and_missing()
    {
        AlertRecipientGuard.Filter(
                ["admin@spst.sk"],
                allowedDomains: [],
                requireAllowlist: true)
            .Should().BeEmpty();
    }

    [Fact]
    public void Allows_any_domain_in_development_without_allowlist()
    {
        AlertRecipientGuard.Filter(
                ["admin@spst.local"],
                allowedDomains: [],
                requireAllowlist: false)
            .Should().Equal("admin@spst.local");
    }
}
