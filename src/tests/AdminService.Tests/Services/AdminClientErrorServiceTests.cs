using AdminService.Services;
using FluentAssertions;

namespace AdminService.Tests.Services;

public class AdminClientErrorServiceTests
{
    [Fact]
    public void Sanitize_strips_markup_and_trims()
    {
        AdminClientErrorService.Sanitize("  <script>boom</script>  ", 80)
            .Should().Be("scriptboom/script");
    }

    [Fact]
    public void Sanitize_returns_null_for_blank()
    {
        AdminClientErrorService.Sanitize("   ", 20).Should().BeNull();
    }

    [Fact]
    public void Sanitize_truncates()
    {
        AdminClientErrorService.Sanitize("abcdef", 3).Should().Be("abc");
    }
}
