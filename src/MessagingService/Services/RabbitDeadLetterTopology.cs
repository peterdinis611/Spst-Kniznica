using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using MessagingService.Options;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using RabbitMQ.Client;

namespace MessagingService.Services;

/// <summary>
/// Declares DLX/DLQ and applies broker policies so existing queues can dead-letter
/// without being redeclared with new arguments.
/// </summary>
public sealed class RabbitDeadLetterTopology(
    IOptions<RabbitMqOptions> options,
    IHttpClientFactory httpClientFactory,
    ILogger<RabbitDeadLetterTopology> logger)
{
    public const string DeadLetterExchange = "spst.library.dlx";

    public static readonly (string Queue, string DeadLetterQueue, string Role)[] Bindings =
    [
        ("spst.library.messaging", "spst.library.messaging.dlq", "Dead-letter · MessagingService"),
        ("spst.library.book-copy-sync", "spst.library.book-copy-sync.dlq", "Dead-letter · dostupnosť exemplárov"),
        ("spst.library.book-catalog-sync", "spst.library.book-catalog-sync.dlq", "Dead-letter · katalóg"),
    ];

    public async Task EnsureAsync(CancellationToken cancellationToken)
    {
        var rabbit = options.Value;
        if (!rabbit.Enabled)
        {
            return;
        }

        try
        {
            await DeclareAmqpAsync(rabbit, cancellationToken);
            await ApplyPoliciesAsync(rabbit, cancellationToken);
            logger.LogInformation("RabbitMQ dead-letter topology is ready");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "RabbitMQ dead-letter topology could not be applied");
        }
    }

    public async Task<int> RequeueAsync(string? deadLetterQueue, CancellationToken cancellationToken)
    {
        var rabbit = options.Value;
        if (!rabbit.Enabled)
        {
            return 0;
        }

        var targets = string.IsNullOrWhiteSpace(deadLetterQueue)
            ? Bindings
            : Bindings.Where(b => string.Equals(b.DeadLetterQueue, deadLetterQueue, StringComparison.Ordinal)).ToArray();

        var factory = CreateFactory(rabbit, "messaging-dlq-replay");
        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        await using var channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);

        var moved = 0;
        foreach (var binding in targets)
        {
            moved += await ReplayQueueAsync(channel, binding.DeadLetterQueue, binding.Queue, cancellationToken);
        }

        return moved;
    }

    private static async Task<int> ReplayQueueAsync(
        IChannel channel,
        string deadLetterQueue,
        string originalQueue,
        CancellationToken cancellationToken)
    {
        var moved = 0;
        for (var i = 0; i < 100; i++)
        {
            var got = await channel.BasicGetAsync(deadLetterQueue, autoAck: false, cancellationToken);
            if (got is null)
            {
                break;
            }

            var props = new BasicProperties
            {
                ContentType = got.BasicProperties.ContentType,
                ContentEncoding = got.BasicProperties.ContentEncoding,
                Headers = got.BasicProperties.Headers,
                DeliveryMode = got.BasicProperties.DeliveryMode,
                CorrelationId = got.BasicProperties.CorrelationId,
                MessageId = got.BasicProperties.MessageId,
                Type = got.BasicProperties.Type,
                AppId = got.BasicProperties.AppId,
                Timestamp = got.BasicProperties.Timestamp,
            };

            await channel.BasicPublishAsync(
                exchange: string.Empty,
                routingKey: originalQueue,
                mandatory: false,
                basicProperties: props,
                body: got.Body,
                cancellationToken: cancellationToken);
            await channel.BasicAckAsync(got.DeliveryTag, multiple: false, cancellationToken);
            moved++;
        }

        return moved;
    }

    private static async Task DeclareAmqpAsync(RabbitMqOptions rabbit, CancellationToken cancellationToken)
    {
        var factory = CreateFactory(rabbit, "messaging-dlq-setup");
        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        await using var channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);

        await channel.ExchangeDeclareAsync(
            exchange: DeadLetterExchange,
            type: ExchangeType.Direct,
            durable: true,
            autoDelete: false,
            cancellationToken: cancellationToken);

        foreach (var binding in Bindings)
        {
            await channel.QueueDeclareAsync(
                queue: binding.DeadLetterQueue,
                durable: true,
                exclusive: false,
                autoDelete: false,
                cancellationToken: cancellationToken);
            await channel.QueueBindAsync(
                queue: binding.DeadLetterQueue,
                exchange: DeadLetterExchange,
                routingKey: binding.DeadLetterQueue,
                cancellationToken: cancellationToken);
        }
    }

    private async Task ApplyPoliciesAsync(RabbitMqOptions rabbit, CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient(RabbitQueueInspector.HttpClientName);
        var vhost = Uri.EscapeDataString(rabbit.VirtualHost);
        var token = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{rabbit.UserName}:{rabbit.Password}"));

        foreach (var binding in Bindings)
        {
            var name = Uri.EscapeDataString($"spst-dlq-{binding.Queue}");
            var url = $"http://{rabbit.HostName}:{rabbit.ManagementPort}/api/policies/{vhost}/{name}";
            var body = JsonSerializer.Serialize(new
            {
                pattern = $"^{System.Text.RegularExpressions.Regex.Escape(binding.Queue)}$",
                definition = new Dictionary<string, string>
                {
                    ["dead-letter-exchange"] = DeadLetterExchange,
                    ["dead-letter-routing-key"] = binding.DeadLetterQueue,
                },
                priority = 10,
                apply_to = "queues",
            });

            using var request = new HttpRequestMessage(HttpMethod.Put, url)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json"),
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Basic", token);
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "RabbitMQ policy {Policy} returned {Status}",
                    binding.Queue,
                    (int)response.StatusCode);
            }
        }
    }

    private static ConnectionFactory CreateFactory(RabbitMqOptions rabbit, string clientName) =>
        new()
        {
            HostName = rabbit.HostName,
            Port = rabbit.Port,
            UserName = rabbit.UserName,
            Password = rabbit.Password,
            VirtualHost = rabbit.VirtualHost,
            ClientProvidedName = clientName,
            RequestedConnectionTimeout = TimeSpan.FromSeconds(4),
        };
}
