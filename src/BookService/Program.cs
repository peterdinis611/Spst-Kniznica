using BookService.Data;
using BookService.Interfaces;
using BookService.Messaging;
using BookService.Repositories;
using BookService.Services;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Serilog;
using SpstKniznica.Caching;
using SpstKniznica.Common.Auth;
using SpstKniznica.Common.Data;
using SpstKniznica.Common.Hosting;
using SpstKniznica.Common.Logging;
using SpstKniznica.Common.Integrations;
using SpstKniznica.Common.Messaging;
using SpstKniznica.Common.FakeData;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);
    builder.UseSpstSerilog("BookService");
    builder.UseSpstNetworkIsolation();

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "BookService API",
            Version = "v1",
            Description = "SPST knižnica – správa kníh, exemplárov a importu."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(builder.Configuration, builder.Environment);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "BookService");
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "BookService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "BookService");
    builder.Services.AddSpstIntegrations(builder.Configuration);

    builder.Services.AddDbContext<BookDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "books.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<IBookRepository, BookRepository>();
    builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
    builder.Services.AddScoped<IBooksService, BooksService>();
    builder.Services.AddScoped<InventoryService>();
    builder.Services.AddScoped<CopyLabelService>();
    builder.Services.AddScoped<CatalogReportService>();
    builder.Services.AddScoped<BookExistenceLookupService>();
    builder.Services.AddScoped<CatalogDenormalizationService>();
    builder.Services.AddScoped<BookingCopyDenormalizationService>();
    builder.Services.AddValidatorsFromAssemblyContaining<Program>();
    builder.Services.AddSpstIntegrationMessaging(builder.Configuration, clientId: "book-service");
    builder.Services.AddSpstCaching(builder.Configuration, instanceName: "spst:");
    builder.Services.AddSpstRequestMetrics(builder.Configuration);
    builder.Services.AddHostedService<CategorySyncHostedService>();
    builder.Services.AddHostedService<BookingCopySyncHostedService>();
    builder.Services.AddHostedService<CatalogSyncRabbitHostedService>();
    builder.Services.AddHostedService<BookingCopySyncRabbitHostedService>();
    builder.Services.AddHostedService<AvailableCopiesReconcileHostedService>();



    builder.Services.AddHttpClient<ICategoryLookup, CategoryLookupClient>(client =>
        {
            var baseUrl = builder.Configuration["CategoryService:BaseUrl"] ?? "http://localhost:5204";
            client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
        })
        .AddSpstResilience();

    builder.Services.AddHttpClient<IAuthorLookup, AuthorLookupClient>(client =>
        {
            var baseUrl = builder.Configuration["AuthorService:BaseUrl"] ?? "http://localhost:5207";
            client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
        })
        .AddSpstResilience();

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<BookDbContext>("database")
        .AddCheck<AuditOutboxHealthCheck>("audit-outbox");

    var demoData = builder.Configuration.GetSection(DemoDataOptions.SectionName).Get<DemoDataOptions>()
        ?? new DemoDataOptions();

    var app = builder.Build();

    Log.Information("Starting BookService in {Environment} environment", app.Environment.EnvironmentName);

    await app.Services.MigrateSpstDatabaseAsync<BookDbContext>(
        "BookService",
        async (db, ct) =>
        {
            await BookIntegrationsSchema.EnsureAsync(db, ct);
            try
            {
                await BookSeed.EnsureSeededAsync(db, ct);
                await BookBogusExpand.EnsureExpandedAsync(db, demoData, ct);
            }
            catch (Exception ex)
            {
                // Seed must never take down the whole catalog API (502 cascade).
                Log.Warning(ex, "BookSeed/Bogus expand failed — service continues without extra demo data");
            }
        });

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
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "BookService v1");
            options.RoutePrefix = "swagger";
        });
    }

    app.UseHttpsRedirection();
    app.UseRouting();
    app.UseSpstAuthentication();
    app.UseSpstRateLimiting();
    app.UseAuthorization();
    app.MapControllers();
    app.MapSpstMetrics("BookService");
    app.MapHealthChecks("/health").AllowAnonymous();

    Log.Information("BookService is ready. Health: /health · Metrics: /metrics");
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
