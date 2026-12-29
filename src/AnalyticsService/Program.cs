using AnalyticsService.Data;
using AnalyticsService.Services;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Serilog;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Logging;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);
    builder.UseSpstSerilog("AnalyticsService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "AnalyticsService API",
            Version = "v1",
            Description = "SPST knižnica – webová analytika a analýza stavu aplikácie."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(
        builder.Configuration,
        builder.Environment,
        requireAuthenticatedByDefault: true);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "AnalyticsService");
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddHttpClient(ApplicationProbeClient.HttpClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(8);
            client.DefaultRequestHeaders.Accept.ParseAdd("*/*");
        });

    builder.Services.AddDbContext<AnalyticsDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "analytics.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<WebAnalyticsService>();
    builder.Services.AddSingleton<ApplicationProbeClient>();
    builder.Services.AddScoped<ApplicationAnalyticsService>();
    builder.Services.Configure<RetentionOptions>(builder.Configuration.GetSection(RetentionOptions.SectionName));
    builder.Services.AddHostedService<AnalyticsRetentionHostedService>();
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "AnalyticsService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "AnalyticsService");
    builder.Services.AddSpstRequestMetrics(builder.Configuration);

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<AnalyticsDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting AnalyticsService in {Environment}; Entra enabled={Enabled}",
        app.Environment.EnvironmentName,
        app.Configuration.GetValue("Entra:Enabled", false));

    await app.Services.MigrateSpstDatabaseAsync<AnalyticsDbContext>(
        "AnalyticsService",
        async (db, ct) => await AnalyticsSchema.EnsureAsync(db, ct));

    app.UseSpstResponseCompression();
    app.UseSpstExceptionHandling();
    app.UseSpstRequestLogging();
    app.UseSpstRequestMetrics();
    app.UseSpstSecurityHeaders();
    app.UseSpstCors();
    if (app.Environment.ShouldExposeSwagger())
    {
        app.UseSwagger();
        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "AnalyticsService v1");
            options.RoutePrefix = "swagger";
        });
    }

    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers().RequireRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy);
    app.MapSpstMetrics("AnalyticsService");
    app.MapHealthChecks("/health").AllowAnonymous();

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
