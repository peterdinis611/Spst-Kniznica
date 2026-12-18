using FluentAssertions;
using FluentValidation.Results;
using SpstKniznica.Common.Errors;

namespace SpstKniznica.Common.Tests.Errors;

public class ValidationGuardTests
{
    [Fact]
    public void Ensure_dictionary_throws_when_errors_present()
    {
        var act = () => ValidationGuard.Ensure(new Dictionary<string, string[]>
        {
            ["Title"] = ["required"],
        });

        act.Should().Throw<AppValidationException>()
            .Which.Errors.Should().ContainKey("Title");
    }

    [Fact]
    public void Ensure_dictionary_noop_when_empty()
    {
        var act = () => ValidationGuard.Ensure(new Dictionary<string, string[]>());
        act.Should().NotThrow();
    }

    [Fact]
    public void Ensure_fluent_result_throws_when_invalid()
    {
        var result = new ValidationResult(
        [
            new ValidationFailure("Isbn", "ISBN is invalid."),
        ]);

        var act = () => ValidationGuard.Ensure(result);

        act.Should().Throw<AppValidationException>()
            .Which.Errors["Isbn"].Should().Contain("ISBN is invalid.");
    }

    [Fact]
    public void AgainstNullOrWhiteSpace_throws_for_blank()
    {
        var act = () => ValidationGuard.AgainstNullOrWhiteSpace("  ", "orderId");

        act.Should().Throw<AppValidationException>()
            .Which.Errors["orderId"].Should().Contain("orderId is required.");
    }

    [Fact]
    public void AgainstOutOfRange_throws_outside_bounds()
    {
        var act = () => ValidationGuard.AgainstOutOfRange(0, 1, 10, "Page");

        act.Should().Throw<AppValidationException>()
            .Which.Errors["Page"][0].Should().Contain("between 1 and 10");
    }
}
