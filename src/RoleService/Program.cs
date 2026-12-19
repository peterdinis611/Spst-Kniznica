using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RoleService.Data;
using RoleService.Services;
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
    builder.UseSpstSerilog("RoleService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "RoleService API",
            Version = "v1",
            Description = "SPST knižnica – lokálne priradenia rolí (Reader / Librarian / Admin)."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(
        builder.Configuration,
        builder.Environment,
        requireAuthenticatedByDefault: true);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "RoleService");
    builder.Services.AddHttpContextAccessor();

    builder.Services.AddDbContext<RoleDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "roles.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<IRoleAssignmentService, RoleAssignmentService>();
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "RoleService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "RoleService");
    builder.Services.AddSpstRequestMetrics(builder.Configuration);

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<RoleDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting RoleService in {Environment}; Entra enabled={Enabled}",
        app.Environment.EnvironmentName,
        app.Configuration.GetValue("Entra:Enabled", false));

    await app.Services.MigrateSpstDatabaseAsync<RoleDbContext>("RoleService");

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
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "RoleService v1");
            options.RoutePrefix = "swagger";
        });
    }

    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers().RequireRateLimiting(RateLimitingServiceCollectionExtensions.SensitiveWritePolicy);
    app.MapSpstMetrics("RoleService");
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
