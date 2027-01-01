using AuthorService.DTOs;
using FluentValidation;
using SpstKniznica.Common.Text;

namespace AuthorService.Validators;

public static partial class AuthorRequestRules
{
    public static void Apply<T>(AbstractValidator<T> validator) where T : IAuthorRequest
    {
        validator.RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Name is required.")
            .MaximumLength(200)
            .Must(HtmlSafety.IsPlainText).WithMessage("Name must be plain text (no HTML).");

        validator.RuleFor(x => x.Biography)
            .MaximumLength(4000)
            .Must(HtmlSafety.IsPlainText).WithMessage("Biography must be plain text (no HTML).");

        validator.RuleFor(x => x.Nationality)
            .MaximumLength(100)
            .Must(HtmlSafety.IsPlainText).WithMessage("Nationality must be plain text (no HTML).");

        var maxYear = DateTime.UtcNow.Year;
        validator.RuleFor(x => x.BirthYear)
            .Must(year => year is null || (year >= 1 && year <= maxYear))
            .WithMessage($"Birth year must be between 1 and {maxYear}.");

        validator.RuleFor(x => x.ProfileUrl)
            .MaximumLength(500)
            .Must(url => HtmlSafety.IsSafeHttpUrl(url))
            .WithMessage("ProfileUrl must be an absolute http(s) URL.");

        validator.RuleFor(x => x.WikidataId)
            .MaximumLength(32)
            .Must(id => string.IsNullOrWhiteSpace(id) || WikidataIdRegex().IsMatch(id.Trim()))
            .WithMessage("WikidataId must look like Q123.");

        validator.RuleFor(x => x.ViafId)
            .MaximumLength(64)
            .Must(id => string.IsNullOrWhiteSpace(id) || ViafIdRegex().IsMatch(id.Trim()))
            .WithMessage("ViafId must be numeric.");
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^Q?\d+$", System.Text.RegularExpressions.RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial System.Text.RegularExpressions.Regex WikidataIdRegex();

    [System.Text.RegularExpressions.GeneratedRegex(@"^\d+$", System.Text.RegularExpressions.RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 250)]
    private static partial System.Text.RegularExpressions.Regex ViafIdRegex();
}
