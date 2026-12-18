namespace CategoryService.Exceptions;

/// <summary>Service alias — prefer throwing <see cref="SpstKniznica.Common.Errors.AppValidationException"/>.</summary>
public class AppValidationException : SpstKniznica.Common.Errors.AppValidationException
{
    public AppValidationException(string message)
        : base(message)
    {
    }

    public AppValidationException(IDictionary<string, string[]> errors)
        : base(errors)
    {
    }

    public AppValidationException(string message, IDictionary<string, string[]> errors)
        : base(message, errors)
    {
    }
}
