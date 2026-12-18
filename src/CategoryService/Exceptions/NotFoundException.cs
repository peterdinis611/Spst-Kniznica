namespace CategoryService.Exceptions;

/// <summary>Service alias — prefer throwing <see cref="SpstKniznica.Common.Errors.NotFoundException"/>.</summary>
public class NotFoundException(string message)
    : SpstKniznica.Common.Errors.NotFoundException(message);
