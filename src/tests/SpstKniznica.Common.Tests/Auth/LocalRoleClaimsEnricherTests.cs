using System.Security.Claims;
using FluentAssertions;
using SpstKniznica.Common.Auth;

namespace SpstKniznica.Common.Tests.Auth;

public sealed class LocalRoleClaimsEnricherTests
{
    private sealed class StubLookup(params string[] roles) : ILocalRoleLookup
    {
        public Task<IReadOnlyList<string>> GetRolesAsync(
            string objectId,
            CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<string>>(roles);
    }

    [Fact]
    public async Task Enrich_merges_local_roles_into_claims()
    {
        var identity = new ClaimsIdentity(
            [
                new Claim("oid", "user-1"),
                new Claim(ClaimTypes.Role, AppRoles.Reader),
            ],
            authenticationType: "test");
        var principal = new ClaimsPrincipal(identity);

        await LocalRoleClaimsEnricher.EnrichAsync(
            principal,
            new StubLookup(AppRoles.Librarian, AppRoles.Admin));

        principal.GetRoles().Should().BeEquivalentTo(
            [AppRoles.Admin, AppRoles.Librarian, AppRoles.Reader]);
        principal.IsInRole(AppRoles.Admin).Should().BeTrue();
        principal.IsStaff().Should().BeTrue();
    }

    [Fact]
    public async Task Enrich_skips_when_object_id_missing()
    {
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, AppRoles.Reader)],
            authenticationType: "test");
        var principal = new ClaimsPrincipal(identity);

        await LocalRoleClaimsEnricher.EnrichAsync(
            principal,
            new StubLookup(AppRoles.Admin));

        principal.GetRoles().Should().Equal(AppRoles.Reader);
    }

    [Fact]
    public async Task Enrich_does_not_duplicate_existing_role()
    {
        var identity = new ClaimsIdentity(
            [
                new Claim("oid", "user-1"),
                new Claim(ClaimTypes.Role, AppRoles.Librarian),
            ],
            authenticationType: "test");
        var principal = new ClaimsPrincipal(identity);

        await LocalRoleClaimsEnricher.EnrichAsync(
            principal,
            new StubLookup(AppRoles.Librarian));

        identity.FindAll(ClaimTypes.Role)
            .Count(c => c.Value.Equals(AppRoles.Librarian, StringComparison.OrdinalIgnoreCase))
            .Should().Be(1);
    }
}
