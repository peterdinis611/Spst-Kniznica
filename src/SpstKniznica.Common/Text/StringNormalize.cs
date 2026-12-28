using System.Text;
using SpstKniznica.Common.Errors;

namespace SpstKniznica.Common.Text;

public static class StringNormalize
{
    public static string? Optional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static string Required(string? value, string field = "value")
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw AppValidationException.ForField(field, $"{field} is required.");
        }

        return value.Trim();
    }

    /// <summary>
    /// Canonical mailbox identity: trim, Unicode NFC, invariant lowercase.
    /// NFC vs NFD forms of the same address must compare as one reader.
    /// </summary>
    public static string? EmailOrNull(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return value.Trim().Normalize(NormalizationForm.FormC).ToLowerInvariant();
    }

    public static string Email(string? value, string field = "email")
        => EmailOrNull(value)
           ?? throw AppValidationException.ForField(field, $"{field} is required.");

    public static bool EmailEquals(string? left, string? right)
    {
        var a = EmailOrNull(left);
        var b = EmailOrNull(right);
        return a is not null && b is not null && string.Equals(a, b, StringComparison.Ordinal);
    }
}
