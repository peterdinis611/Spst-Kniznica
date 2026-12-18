using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace SpstKniznica.Common.Hosting;

public static class ExceptionHandlingExtensions
{
    /// <summary>
    /// Consistent invalid ModelState → application/problem+json (same shape as middleware).
    /// </summary>
    public static IMvcBuilder AddSpstProblemDetails(this IMvcBuilder mvc)
    {
        mvc.ConfigureApiBehaviorOptions(options =>
        {
            options.InvalidModelStateResponseFactory = context =>
            {
                var errors = context.ModelState
                    .Where(pair => pair.Value is { Errors.Count: > 0 })
                    .ToDictionary(
                        pair => string.IsNullOrWhiteSpace(pair.Key) ? "error" : pair.Key,
                        pair => pair.Value!.Errors
                            .Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage)
                                ? "The value is invalid."
                                : e.ErrorMessage)
                            .Distinct()
                            .ToArray(),
                        StringComparer.OrdinalIgnoreCase);

                var problem = new
                {
                    type = "https://httpstatuses.com/400",
                    title = "Validation failed",
                    status = StatusCodes.Status400BadRequest,
                    detail = "One or more validation errors occurred.",
                    instance = context.HttpContext.Request.Path.Value,
                    errors,
                    traceId = context.HttpContext.TraceIdentifier,
                };

                return new BadRequestObjectResult(problem)
                {
                    ContentTypes = { "application/problem+json" },
                };
            };
        });

        return mvc;
    }

    public static IApplicationBuilder UseSpstExceptionHandling(this IApplicationBuilder app)
        => app.UseMiddleware<ExceptionHandlingMiddleware>();
}
