using MessagingService.Data;
using MessagingService.Interfaces;
using MessagingService.Messaging.Kafka;
using MessagingService.Messaging.RabbitMq;
using MessagingService.Options;
using MessagingService.Services;
using Microsoft.EntityFrameworkCore;
using Serilog;
using SpstKniznica.Caching;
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
    builder.UseSpstSerilog("MessagingService");
    builder.UseSpstNetworkIsolation();

    builder.Services.Configure<KafkaOptions>(builder.Configuration.GetSection(KafkaOptions.SectionName));
    builder.Services.Configure<RabbitMqOptions>(builder.Configuration.GetSection(RabbitMqOptions.SectionName));

    builder.Services.AddControllers().AddSpstProblemDetails();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new()
        {
            Title = "MessagingService API",
            Version = "v1",
            Description = "SPST knižnica – Kafka/RabbitMQ bridge a väzba kniha↔kategória (1:N)."
        });
    });
    builder.Services.AddSpstCors(builder.Configuration, builder.Environment);
    builder.Services.AddSpstResponseCompression();
    builder.Services.AddSpstEntraAuthentication(builder.Configuration, builder.Environment);
    builder.Services.AddSpstApiRateLimiting(builder.Configuration, "MessagingService");
    builder.Services.AddSpstAuditLoggingToAdmin(builder.Configuration, sourceService: "MessagingService");
    builder.Services.AddSpstCentralLogging(builder.Configuration, sourceService: "MessagingService");

    builder.Services.AddDbContext<MessagingDbContext>(options =>
        options.UseSpstDatabase(builder.Configuration, "messaging.db")
            .ConfigureSpstMigrations());

    builder.Services.AddScoped<ILibraryRelationService, LibraryRelationService>();
    builder.Services.AddHttpClient(RabbitQueueInspector.HttpClientName, client =>
    {
        client.Timeout = TimeSpan.FromSeconds(4);
    });
    builder.Services.AddScoped<RabbitQueueInspector>();
    builder.Services.AddSingleton<RabbitDeadLetterTopology>();
    builder.Services.AddSpstCaching(builder.Configuration, instanceName: "spst:");

    var kafkaEnabled = builder.Configuration.GetValue("Kafka:Enabled", true);
    var rabbitEnabled = builder.Configuration.GetValue("RabbitMq:Enabled", true);

    // Register each transport as IEventPublisher so /api/messaging/publish can target kafka|rabbit|all.
    // Both consumers may apply the same event — LibraryRelationService upserts are idempotent.
    if (kafkaEnabled)
    {
        builder.Services.AddSingleton<KafkaEventPublisher>();
        builder.Services.AddSingleton<IEventPublisher>(sp => sp.GetRequiredService<KafkaEventPublisher>());
        builder.Services.AddHostedService<KafkaConsumerHostedService>();
    }

    if (rabbitEnabled)
    {
        builder.Services.AddSingleton<RabbitMqEventPublisher>();
        builder.Services.AddSingleton<IEventPublisher>(sp => sp.GetRequiredService<RabbitMqEventPublisher>());
        builder.Services.AddHostedService<RabbitMqConsumerHostedService>();
        builder.Services.AddHostedService<RabbitDeadLetterSetupHostedService>();
    }

    builder.Services.AddHealthChecks()
        .AddDbContextCheck<MessagingDbContext>("database");

    var app = builder.Build();

    Log.Information(
        "Starting MessagingService. Kafka={KafkaEnabled}, RabbitMQ={RabbitEnabled}",
        kafkaEnabled,
        rabbitEnabled);

    await app.Services.MigrateSpstDatabaseAsync<MessagingDbContext>("MessagingService");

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
            options.SwaggerEndpoint("/swagger/v1/swagger.json", "MessagingService v1");
            options.RoutePrefix = "swagger";
        });
    }

    app.UseHttpsRedirection();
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
