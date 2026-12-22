using FluentAssertions;
using SpstKniznica.Common.Auth;

namespace SpstKniznica.Common.Tests.Auth;

public class InternalApiKeyResolverTests
{
    [Fact]
    public void Outbound_prefers_target_key_over_shared_key()
    {
        var options = new InternalApiOptions
        {
            SharedKey = "shared-key-value-not-used-here",
            OutboundKeys = { [InternalApiTargets.BookService] = "book-incoming-key-32chars-min!!" },
        };

        InternalApiKeyResolver.ResolveOutbound(options, InternalApiTargets.BookService)
            .Should().Be("book-incoming-key-32chars-min!!");
    }

    [Fact]
    public void Outbound_falls_back_to_shared_key_when_per_service_keys_are_off()
    {
        var options = new InternalApiOptions { SharedKey = "shared-dev-key" };

        InternalApiKeyResolver.ResolveOutbound(options, InternalApiTargets.EmailService)
            .Should().Be("shared-dev-key");
    }

    [Fact]
    public void Outbound_does_not_fall_back_when_per_service_keys_are_required()
    {
        var options = new InternalApiOptions
        {
            SharedKey = "shared-should-be-ignored-in-prod-mode",
            RequirePerServiceKeys = true,
        };

        InternalApiKeyResolver.ResolveOutbound(options, InternalApiTargets.EmailService)
            .Should().BeNull();
    }

    [Fact]
    public void Incoming_accepts_only_incoming_key_when_per_service_keys_are_required()
    {
        var options = new InternalApiOptions
        {
            IncomingKey = "incoming-only",
            SharedKey = "shared-legacy",
            RequirePerServiceKeys = true,
        };

        InternalApiKeyResolver.AcceptedIncomingKeys(options)
            .Should().Equal("incoming-only");
    }
}
