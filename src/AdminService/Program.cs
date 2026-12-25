using AdminService.Data;
using AdminService.Services;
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
    builder.UseSpstSerilog("AdminService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "AdminService API",
            Version = "v1",
            Description = "SPST knižnica – admin pult (Entra role Admin/Librarian)."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(
        builder.Configuration,
        builder.Environment,
        requireAuthenticatedByDefault: true);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "AdminService");
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddHttpClient("admin-downstream", client =>
        {
            client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
        })
        .AddSpstResilienceTight();

    builder.Services.AddDbContext<AdminDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "admin.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<AuditLogService>();
    builder.Services.AddScoped<IAuditSink>(sp => sp.GetRequiredService<AuditLogService>());
    builder.Services.Configure<RetentionOptions>(builder.Configuration.GetSection(RetentionOptions.SectionName));
    builder.Services.AddHostedService<AuditRetentionHostedService>();
    builder.Services.AddSpstAuditLogging();
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "AdminService");

    builder.Services.AddSingleton<AdminService.Services.AdminDownstreamClient>();
    builder.Services.AddSingleton<AdminService.Services.AdminDashboardService>();
    builder.Services.AddSingleton<AdminService.Services.AdminOverviewService>();
    builder.Services.AddSingleton<AdminService.Services.AdminAlertService>();
    builder.Services.Configure<AdminService.Options.AlertNotifyOptions>(
        builder.Configuration.GetSection(AdminService.Options.AlertNotifyOptions.SectionName));
    builder.Services.AddSingleton<AdminService.Services.AdminAlertNotifyService>();
    builder.Services.AddSingleton<AdminService.Services.AdminClientErrorService>();
    builder.Services.AddHostedService<AdminService.Services.AdminAlertNotifyHostedService>();

    var alerts = builder.Configuration.GetSection(AdminService.Options.AlertNotifyOptions.SectionName)
        .Get<AdminService.Options.AlertNotifyOptions>() ?? new AdminService.Options.AlertNotifyOptions();
    var allowedDomains = builder.Configuration.GetSection("EmailDispatch:AllowedRecipientDomains").Get<string[]>()
        ?? [];
    if (builder.Environment.IsProduction() && alerts.NotifyEnabled)
    {
        if (allowedDomains.Length == 0)
        {
            throw new InvalidOperationException(
                "EmailDispatch:AllowedRecipientDomains must be set so Alerts:NotifyEmails can be validated.");
        }

        foreach (var raw in alerts.NotifyEmails ?? [])
        {
            var email = raw.Trim();
            var at = email.LastIndexOf('@');
            if (at <= 0 || at == email.Length - 1)
            {
                throw new InvalidOperationException($"Alerts:NotifyEmails contains an invalid address '{email}'.");
            }

            var domain = email[(at + 1)..];
            if (!allowedDomains.Any(d => domain.Equals(d.Trim(), StringComparison.OrdinalIgnoreCase)))
            {
                throw new InvalidOperationException(
                    $"Alerts:NotifyEmails '{email}' is outside EmailDispatch:AllowedRecipientDomains.");
            }
        }
    }
    builder.Services.AddHealthChecks()
        .AddDbContextCheck<AdminDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting AdminService in {Environment}; Entra enabled={Enabled}",
        app.Environment.EnvironmentName,
        app.Configuration.GetValue("Entra:Enabled", false));

    await app.Services.MigrateSpstDatabaseAsync<AdminDbContext>(
        "AdminService",
        async (db, ct) => await AdminSchema.EnsureAsync(db, ct));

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
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "AdminService v1");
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
