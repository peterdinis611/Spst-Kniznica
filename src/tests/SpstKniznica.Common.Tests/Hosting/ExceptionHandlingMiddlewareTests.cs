using System.Net;
using System.Text.Json;
using FluentAssertions;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using SpstKniznica.Common.Errors;
using SpstKniznica.Common.Hosting;

namespace SpstKniznica.Common.Tests.Hosting;

public class ExceptionHandlingMiddlewareTests
{
    [Fact]
    public async Task InvokeAsync_maps_app_validation_to_400_problem_json()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new AppValidationException(new Dictionary<string, string[]>
            {
                ["Title"] = ["Title is required."],
            }),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be((int)HttpStatusCode.BadRequest);
        context.Response.ContentType.Should().Be("application/problem+json");
        var payload = await ReadJson(context);
        payload.GetProperty("title").GetString().Should().Be("Validation failed");
        payload.GetProperty("detail").GetString().Should().Contain("validation");
        payload.GetProperty("errors").GetProperty("Title")[0].GetString()
            .Should().Be("Title is required.");
        payload.GetProperty("traceId").GetString().Should().NotBeNullOrWhiteSpace();
    }

    [Fact]
    public async Task InvokeAsync_maps_fluent_validation_to_400()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var failures = new List<ValidationFailure>
        {
            new("Isbn", "ISBN is invalid."),
        };
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new ValidationException(failures),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(400);
        var payload = await ReadJson(context);
        payload.GetProperty("errors").GetProperty("Isbn")[0].GetString()
            .Should().Be("ISBN is invalid.");
    }

    [Fact]
    public async Task InvokeAsync_maps_not_found_to_404()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new NotFoundException("Book missing"),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(404);
        var payload = await ReadJson(context);
        payload.GetProperty("detail").GetString().Should().Be("Book missing");
    }

    [Fact]
    public async Task InvokeAsync_maps_conflict_to_409()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new ConflictException("Duplicate key"),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(409);
        var payload = await ReadJson(context);
        payload.GetProperty("title").GetString().Should().Be("Conflict");
    }

    [Fact]
    public async Task InvokeAsync_maps_rate_limited_to_429_with_retry_after()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new RateLimitedException("Too fast") { RetryAfterSeconds = 60 },
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(429);
        context.Response.Headers.RetryAfter.ToString().Should().Be("60");
        var payload = await ReadJson(context);
        payload.GetProperty("title").GetString().Should().Be("Too many requests");
    }

    [Fact]
    public async Task InvokeAsync_maps_argument_exception_to_400()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new ArgumentException("Email is required.", "to"),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(400);
        var payload = await ReadJson(context);
        payload.GetProperty("errors").GetProperty("to")[0].GetString()
            .Should().Contain("Email is required.");
    }

    [Fact]
    public async Task InvokeAsync_masks_exception_message_on_500()
    {
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        var sut = new ExceptionHandlingMiddleware(
            _ => throw new InvalidOperationException("secret connection string leaked"),
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        await sut.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(500);
        var payload = await ReadJson(context);
        var json = payload.ToString();
        json.Should().NotContain("secret connection string");
        payload.GetProperty("detail").GetString()
            .Should().Be("An unexpected error occurred. Please try again later.");
        payload.GetProperty("errors").GetProperty("error")[0].GetString()
            .Should().Be("Please try again later.");
    }

    private static async Task<JsonElement> ReadJson(HttpContext context)
    {
        context.Response.Body.Position = 0;
        using var doc = await JsonDocument.ParseAsync(context.Response.Body);
        return doc.RootElement.Clone();
    }
}
