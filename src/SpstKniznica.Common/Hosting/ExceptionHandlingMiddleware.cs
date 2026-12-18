using System.Net;
using System.Text.Json;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using SpstKniznica.Common.Errors;

namespace SpstKniznica.Common.Hosting;

/// <summary>
/// Maps known domain exceptions to RFC 7807 Problem Details JSON.
/// Unknown failures become a masked 500 (message never leaked).
/// </summary>
public sealed class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception exception)
            when (exception is not OperationCanceledException
                || !context.RequestAborted.IsCancellationRequested)
        {
            await WriteProblemAsync(context, exception);
        }
    }

    private async Task WriteProblemAsync(HttpContext context, Exception exception)
    {
        var (status, title, errors, detail) = Map(exception);

        if (status == HttpStatusCode.InternalServerError)
        {
            logger.LogError(
                exception,
                "Unhandled exception for {Method} {Path}",
                context.Request.Method,
                context.Request.Path);
        }
        else
        {
            logger.LogWarning(
                exception,
                "Handled exception ({Status}) for {Method} {Path}",
                (int)status,
                context.Request.Method,
                context.Request.Path);
        }

        if (context.Response.HasStarted)
        {
            throw exception;
        }

        context.Response.Clear();
        context.Response.ContentType = "application/problem+json";
        context.Response.StatusCode = (int)status;

        if (exception is RateLimitedException { RetryAfterSeconds: int retryAfter } && retryAfter > 0)
        {
            context.Response.Headers.RetryAfter = retryAfter.ToString();
        }

        var payload = new
        {
            type = $"https://httpstatuses.com/{(int)status}",
            title,
            status = (int)status,
            detail,
            instance = context.Request.Path.Value,
            errors,
            traceId = context.TraceIdentifier,
        };

        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
    }

    internal static (
        HttpStatusCode Status,
        string Title,
        IReadOnlyDictionary<string, string[]> Errors,
        string Detail) Map(Exception exception)
        => exception switch
        {
            AppValidationException appValidation => (
                HttpStatusCode.BadRequest,
                "Validation failed",
                appValidation.Errors,
                appValidation.Message),
            ValidationException fluentValidation => (
                HttpStatusCode.BadRequest,
                "Validation failed",
                fluentValidation.Errors
                    .GroupBy(e => string.IsNullOrWhiteSpace(e.PropertyName) ? "error" : e.PropertyName)
                    .ToDictionary(
                        g => g.Key,
                        g => g.Select(e => e.ErrorMessage).Distinct().ToArray(),
                        StringComparer.OrdinalIgnoreCase),
                "One or more validation errors occurred."),
            NotFoundException or KeyNotFoundException => (
                HttpStatusCode.NotFound,
                "Resource not found",
                SingleError(exception.Message),
                exception.Message),
            ConflictException => (
                HttpStatusCode.Conflict,
                "Conflict",
                SingleError(exception.Message),
                exception.Message),
            RateLimitedException => (
                HttpStatusCode.TooManyRequests,
                "Too many requests",
                SingleError(exception.Message),
                exception.Message),
            ArgumentException argument => (
                HttpStatusCode.BadRequest,
                "Validation failed",
                SingleError(
                    string.IsNullOrWhiteSpace(argument.ParamName) ? "error" : argument.ParamName!,
                    argument.Message),
                argument.Message),
            UnauthorizedAccessException => (
                HttpStatusCode.Forbidden,
                "Forbidden",
                SingleError(exception.Message),
                exception.Message),
            FormatException => (
                HttpStatusCode.BadRequest,
                "Validation failed",
                SingleError(exception.Message),
                exception.Message),
            _ => (
                HttpStatusCode.InternalServerError,
                "An unexpected error occurred",
                SingleError("Please try again later."),
                "An unexpected error occurred. Please try again later."),
        };

    private static IReadOnlyDictionary<string, string[]> SingleError(string message)
        => SingleError("error", message);

    private static IReadOnlyDictionary<string, string[]> SingleError(string field, string message)
        => new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            [field] = [message],
        };
}
