using FluentAssertions;
using SpstKniznica.Common.Text;

namespace SpstKniznica.Common.Tests.Text;

public class SearchTokensTests
{
    [Fact]
    public void Split_folds_and_deduplicates_terms()
    {
        SearchTokens.Split("  Python, program  PYTHON ")
            .Should()
            .Equal("python", "program");
    }

    [Fact]
    public void Split_returns_empty_for_blank()
    {
        SearchTokens.Split("   ").Should().BeEmpty();
    }
}
