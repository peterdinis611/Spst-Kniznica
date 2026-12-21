using FluentAssertions;
using SpstKniznica.Caching;

namespace SpstKniznica.Caching.Tests;

public class CacheKeyRulesTests
{
    [Theory]
    [InlineData("books:list:p:ABC")]
    [InlineData("book:c3333333-3333-4333-8333-33333333301b")]
    [InlineData("demo/hello")]
    public void NormalizeKey_accepts_catalog_keys(string key)
    {
        CacheKeyRules.NormalizeKey(key).Should().Be(key);
    }

    [Theory]
    [InlineData("")]
    [InlineData("lock:fill:books:1")]
    [InlineData("bad key")]
    [InlineData("star*")]
    public void NormalizeKey_rejects_unsafe_keys(string key)
    {
        var act = () => CacheKeyRules.NormalizeKey(key);
        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void NormalizePrefix_requires_literal_prefix()
    {
        CacheKeyRules.NormalizePrefix("books:").Should().Be("books:");
        var act = () => CacheKeyRules.NormalizePrefix("bo");
        act.Should().Throw<ArgumentException>();
        var wildcard = () => CacheKeyRules.NormalizePrefix("books:*");
        wildcard.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void NormalizeTtl_clamps_to_policy()
    {
        CacheKeyRules.NormalizeTtl(null, 300).Should().Be(TimeSpan.FromSeconds(300));
        CacheKeyRules.NormalizeTtl(60, 300).Should().Be(TimeSpan.FromSeconds(60));
        var act = () => CacheKeyRules.NormalizeTtl(0, 300);
        act.Should().Throw<ArgumentOutOfRangeException>();
    }

    [Fact]
    public void Catalog_scope_expands_known_prefixes()
    {
        var prefixes = CacheInvalidationScopes.Resolve(["catalog"]);
        prefixes.Should().Contain(CacheKeys.BookListPrefix);
        prefixes.Should().Contain(CacheKeys.AuthorPrefix);
        prefixes.Should().Contain(CacheKeys.RelationPrefix);
        prefixes.Should().NotContain(CacheKeys.BookingPrefix);
    }
}
