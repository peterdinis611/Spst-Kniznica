using FluentAssertions;
using LogService.Services;

namespace LogService.Tests.Services;

public class ErrorAlertNotifierTests
{
    [Theory]
    [InlineData("Error", true)]
    [InlineData("Fatal", true)]
    [InlineData("error", true)]
    [InlineData("Warning", false)]
    [InlineData("Information", false)]
    [InlineData(null, false)]
    public void IsErrorLevel_matches_error_and_fatal(string? level, bool expected)
    {
        ErrorAlertNotifier.IsErrorLevel(level).Should().Be(expected);
    }
}
