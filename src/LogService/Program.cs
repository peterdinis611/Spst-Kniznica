using LogService.Data;
using LogService.Services;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Serilog;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Hosting;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);
    builder.UseSpstSerilog("LogService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "LogService API",
            Version = "v1",
            Description = "SPST knižnica – centrálne aplikačné logy (ingest + admin query)."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(
        builder.Configuration,
        builder.Environment,
        requireAuthenticatedByDefault: true);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "LogService");
    builder.Services.AddHttpContextAccessor();

    builder.Services.AddDbContext<LogDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "logs.db")
            .ConfigureSpstMigrations());

    builder.Services.AddHttpClient(LogService.Services.ErrorAlertNotifier.HttpClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(8);
        });
    builder.Services.AddSingleton<LogService.Services.ErrorAlertNotifier>();
    builder.Services.AddScoped<ApplicationLogService>();
    builder.Services.Configure<RetentionOptions>(builder.Configuration.GetSection(RetentionOptions.SectionName));
    builder.Services.AddHostedService<LogRetentionHostedService>();
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "LogService");

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<LogDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting LogService in {Environment}; Entra enabled={Enabled}",
        app.Environment.EnvironmentName,
        app.Configuration.GetValue("Entra:Enabled", false));

    await app.Services.MigrateSpstDatabaseAsync<LogDbContext>(
        "LogService",
        async (db, ct) => await LogSchema.EnsureAsync(db, ct));

    app.UseSpstResponseCompression();
    app.UseSpstExceptionHandling();
    app.UseSpstRequestLogging();
    app.UseSpstSecurityHeaders();
    app.UseSpstCors();
    if (app.Environment.ShouldExposeSwagger())
    {
        app.UseSwagger();
        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "LogService v1");
            options.RoutePrefix = "swagger";
        });
    }

    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers().RequireRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy);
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
