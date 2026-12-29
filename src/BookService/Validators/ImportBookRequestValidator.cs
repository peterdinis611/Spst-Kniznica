using BookService.DTOs;
using FluentValidation;

namespace BookService.Validators;

/// <summary>
/// Import validates ISBN uniqueness in one batch query after mapping.
/// </summary>
public sealed class ImportBookRequestValidator : AbstractValidator<CreateBookRequest>
{
    public ImportBookRequestValidator()
    {
        BookValidationRules.ApplyCommonRules(this);
    }
}
