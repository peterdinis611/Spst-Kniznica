using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Serilog;
using GatewayService.Health;
using GatewayService.Resilience;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Logging;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);
    builder.Configuration.AddJsonFile("reverse-proxy.json", optional: false, reloadOnChange: true);
    // reverse-proxy.json is added after CreateBuilder, so re-apply env/CLI (compose profile `app`
    // overrides YARP destinations to Docker DNS names).
    builder.Configuration.AddEnvironmentVariables();
    builder.Configuration.AddCommandLine(args);
    builder.UseSpstSerilog("GatewayService");
    // Production binds gateway to loopback; only Caddy → Next is public.
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "GatewayService API",
            Version = "v1",
            Description = "SPST knižnica – API Gateway (YARP) pre Book, Category, Author, Booking, Workers, Messaging, Cache, Auth, Admin, Email a Roles."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(builder.Configuration, builder.Environment);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "GatewayService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "GatewayService");
    builder.Services.AddSpstForwardedHeaders(builder.Configuration);
    builder.Services.AddSpstRequestMetrics(builder.Configuration);

    builder.Services.AddSpstYarpForwarderResilience();

    builder.Services
        .AddReverseProxy()
        .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

    builder.Services.AddHttpClient("gateway-ready")
        .AddSpstResilienceTight();

    var bookBase = builder.Configuration["Services:BookService"]?.TrimEnd('/')
        ?? "http://localhost:5203";
    var bookingBase = builder.Configuration["Services:BookingService"]?.TrimEnd('/')
        ?? "http://localhost:5208";
    var authorBase = builder.Configuration["Services:AuthorService"]?.TrimEnd('/')
        ?? "http://localhost:5207";
    var categoryBase = builder.Configuration["Services:CategoryService"]?.TrimEnd('/')
        ?? "http://localhost:5204";
    var emailBase = builder.Configuration["Services:EmailService"]?.TrimEnd('/')
        ?? "http://localhost:5212";
    var authBase = builder.Configuration["Services:AuthService"]?.TrimEnd('/')
        ?? "http://localhost:5210";

    builder.Services.AddHealthChecks()
        .AddCheck("self", () => HealthCheckResult.Healthy("GatewayService"), tags: ["live"])
        .Add(new HealthCheckRegistration(
            "book",
            sp => new DownstreamReadyCheck(
                "BookService",
                $"{bookBase}/health",
                sp.GetRequiredService<IHttpClientFactory>()),
            failureStatus: HealthStatus.Unhealthy,
            tags: ["ready", "core"]))
        .Add(new HealthCheckRegistration(
            "booking",
            sp => new DownstreamReadyCheck(
                "BookingService",
                $"{bookingBase}/health",
                sp.GetRequiredService<IHttpClientFactory>()),
            failureStatus: HealthStatus.Unhealthy,
            tags: ["ready", "core"]))
        .Add(new HealthCheckRegistration(
            "author",
            sp => new DownstreamReadyCheck(
                "AuthorService",
                $"{authorBase}/health",
                sp.GetRequiredService<IHttpClientFactory>(),
                HealthStatus.Degraded),
            failureStatus: HealthStatus.Degraded,
            tags: ["ready", "catalog"]))
        .Add(new HealthCheckRegistration(
            "category",
            sp => new DownstreamReadyCheck(
                "CategoryService",
                $"{categoryBase}/health",
                sp.GetRequiredService<IHttpClientFactory>(),
                HealthStatus.Degraded),
            failureStatus: HealthStatus.Degraded,
            tags: ["ready", "catalog"]))
        .Add(new HealthCheckRegistration(
            "email",
            sp => new DownstreamReadyCheck(
                "EmailService",
                $"{emailBase}/health",
                sp.GetRequiredService<IHttpClientFactory>(),
                HealthStatus.Degraded),
            failureStatus: HealthStatus.Degraded,
            tags: ["ready", "ops"]))
        .Add(new HealthCheckRegistration(
            "auth",
            sp => new DownstreamReadyCheck(
                "AuthService",
                $"{authBase}/health",
                sp.GetRequiredService<IHttpClientFactory>(),
                HealthStatus.Degraded),
            failureStatus: HealthStatus.Degraded,
            tags: ["ready", "ops"]))
        .Add(new HealthCheckRegistration(
            "redis",
            sp => new RedisReadyCheck(sp.GetRequiredService<IConfiguration>()),
            failureStatus: HealthStatus.Degraded,
            tags: ["ready", "ops"]));

    var app = builder.Build();

    Log.Information("Starting GatewayService in {Environment}", app.Environment.EnvironmentName);

    app.UseSpstForwardedHeaders();
    app.UseSpstHstsWhenPublic(app.Environment);
    app.UseSpstSecurityHeaders();
    app.UseSpstResponseCompression();
    app.UseSpstExceptionHandling();
    app.UseSpstRequestLogging();
    app.UseSpstRequestMetrics();
    app.UseSpstCors();

    if (app.Environment.ShouldExposeSwagger())
    {
        app.UseSwagger();
        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "GatewayService v1");
            options.SwaggerEndpoint("/books/swagger/v1/swagger.json", "BookService");
            options.SwaggerEndpoint("/categories/swagger/v1/swagger.json", "CategoryService");
            options.SwaggerEndpoint("/authors/swagger/v1/swagger.json", "AuthorService");
            options.SwaggerEndpoint("/bookings/swagger/v1/swagger.json", "BookingService");
            options.SwaggerEndpoint("/workers/swagger/v1/swagger.json", "WorkersService");
            options.SwaggerEndpoint("/messaging/swagger/v1/swagger.json", "MessagingService");
            options.SwaggerEndpoint("/cache/swagger/v1/swagger.json", "CacheService");
            options.SwaggerEndpoint("/auth/swagger/v1/swagger.json", "AuthService");
            options.SwaggerEndpoint("/admin/swagger/v1/swagger.json", "AdminService");
            options.SwaggerEndpoint("/email/swagger/v1/swagger.json", "EmailService");
            options.SwaggerEndpoint("/roles/swagger/v1/swagger.json", "RoleService");
            options.SwaggerEndpoint("/logs/swagger/v1/swagger.json", "LogService");
            options.SwaggerEndpoint("/analytics/swagger/v1/swagger.json", "AnalyticsService");
            options.RoutePrefix = "swagger";
        });
    }

    // HTTPS redirect only when the request itself is HTTPS-capable or terminated upstream.
    if (!app.Environment.IsDevelopment())
    {
        app.UseHttpsRedirection();
    }

    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers();
    app.MapSpstMetrics("GatewayService");

    // Liveness: process is up (does not require Book/Booking).
    app.MapHealthChecks("/health", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("live"),
        ResponseWriter = WriteMinimalHealthAsync,
    }).AllowAnonymous();

    // Readiness: core deps must be up; author/category may degrade the status.
    // Detailed topology is Staff-only via /api/gateway/status.
    app.MapHealthChecks("/health/ready", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("ready"),
        ResponseWriter = WriteReadyResponseAsync,
    }).AllowAnonymous();

    if (app.Environment.ShouldExposeSwagger())
    {
        app.MapGet("/", () => Results.Redirect("/swagger")).AllowAnonymous();
    }
    else
    {
        app.MapGet("/", () => Results.Ok(new
        {
            service = "GatewayService",
            health = "/health",
            ready = "/health/ready",
        })).AllowAnonymous();
    }

    app.MapReverseProxy().RequireRateLimiting(RateLimitingServiceCollectionExtensions.GatewayEdgePolicy);

    await app.RunAsync();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    await Log.CloseAndFlushAsync();
}

static async Task WriteMinimalHealthAsync(HttpContext context, HealthReport report)
{
    context.Response.ContentType = "application/json";
    context.Response.StatusCode = report.Status == HealthStatus.Healthy
        ? StatusCodes.Status200OK
        : StatusCodes.Status503ServiceUnavailable;

    await context.Response.WriteAsJsonAsync(new
    {
        status = report.Status == HealthStatus.Healthy ? "Healthy" : "Unhealthy",
    });
}

static async Task WriteReadyResponseAsync(HttpContext context, HealthReport report)
{
    context.Response.ContentType = "application/json";

    var status = report.Status switch
    {
        HealthStatus.Healthy => "Healthy",
        HealthStatus.Degraded => "Degraded",
        _ => "Unhealthy",
    };

    context.Response.StatusCode = report.Status switch
    {
        HealthStatus.Healthy => StatusCodes.Status200OK,
        HealthStatus.Degraded => StatusCodes.Status200OK,
        _ => StatusCodes.Status503ServiceUnavailable,
    };

    // Public readiness: status only — no check counts / topology (Staff: /api/gateway/status).
    await context.Response.WriteAsJsonAsync(new { status });
}
