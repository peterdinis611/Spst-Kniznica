using AuthService.Data;
using AuthService.Options;
using AuthService.Services;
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
    builder.UseSpstSerilog("AuthService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "AuthService API",
            Version = "v1",
            Description = "SPST knižnica – Entra ID profil, konfigurácia a session informácie."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(
        builder.Configuration,
        builder.Environment,
        requireAuthenticatedByDefault: true);

    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "AuthService");

    builder.Services.Configure<AuthPresentationOptions>(
        builder.Configuration.GetSection(AuthPresentationOptions.SectionName));

    builder.Services.AddDbContext<AuthDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "auth.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<IAuthSettingsProvider, AuthSettingsProvider>();
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "AuthService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "AuthService");

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<AuthDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting AuthService in {Environment}; Entra enabled={Enabled}",
        app.Environment.EnvironmentName,
        app.Configuration.GetValue("Entra:Enabled", false));

    await app.Services.MigrateSpstDatabaseAsync<AuthDbContext>("AuthService");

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
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "AuthService v1");
            options.RoutePrefix = "swagger";
        });
    }
    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers();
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
