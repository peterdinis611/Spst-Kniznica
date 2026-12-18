using FluentValidation.Results;

namespace SpstKniznica.Common.Errors;

/// <summary>
/// Shared helpers that turn validation dictionaries / FluentValidation results into exceptions.
/// </summary>
public static class ValidationGuard
{
    public static void Ensure(IReadOnlyDictionary<string, string[]> errors)
    {
        if (errors.Count > 0)
        {
            throw new AppValidationException(errors.ToDictionary(
                pair => pair.Key,
                pair => pair.Value,
                StringComparer.OrdinalIgnoreCase));
        }
    }

    public static void Ensure(ValidationResult result)
    {
        if (!result.IsValid)
        {
            throw new AppValidationException(result.ToDictionary());
        }
    }

    public static void AgainstNullOrWhiteSpace(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw AppValidationException.ForField(field, $"{field} is required.");
        }
    }

    public static void AgainstOutOfRange(int value, int min, int max, string field)
    {
        if (value < min || value > max)
        {
            throw AppValidationException.ForField(
                field,
                $"{field} must be between {min} and {max}.");
        }
    }
}
