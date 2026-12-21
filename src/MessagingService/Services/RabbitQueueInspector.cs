using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using MessagingService.DTOs;
using MessagingService.Options;
using Microsoft.Extensions.Options;
using RabbitMQ.Client;

namespace MessagingService.Services;

public sealed class RabbitQueueInspector(
    IOptions<RabbitMqOptions> options,
    IHttpClientFactory httpClientFactory,
    ILogger<RabbitQueueInspector> logger)
{
    public const string HttpClientName = "rabbit-management";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private static readonly (string Name, string Role)[] ExpectedQueues =
    [
        ("spst.library.messaging", "MessagingService · relácie katalógu"),
        ("spst.library.book-copy-sync", "BookService · dostupnosť exemplárov"),
        ("spst.library.book-catalog-sync", "BookService · kategórie a autori"),
    ];

    public async Task<RabbitQueueBoardDto> GetBoardAsync(CancellationToken cancellationToken = default)
    {
        var rabbit = options.Value;
        var host = $"{rabbit.HostName}:{rabbit.Port}";
        if (!rabbit.Enabled)
        {
            return new RabbitQueueBoardDto
            {
                Enabled = false,
                Reachable = false,
                Host = host,
                Exchange = rabbit.Exchange,
                Detail = "RabbitMQ je v konfigurácii vypnutý.",
                Queues = ExpectedQueues.Select(q => Missing(q.Name, q.Role)).ToList(),
                QueueCount = ExpectedQueues.Length,
            };
        }

        try
        {
            var queues = await ReadManagementAsync(rabbit, cancellationToken)
                ?? await ReadPassiveAsync(rabbit, cancellationToken);
            var merged = MergeExpected(queues);
            return new RabbitQueueBoardDto
            {
                Enabled = true,
                Reachable = true,
                Host = host,
                Exchange = rabbit.Exchange,
                Queues = merged,
                QueueCount = merged.Count,
                RunningCount = merged.Count(q => q.Consumers > 0 || q.State is "running" or "idle"),
            };
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "RabbitMQ queue inspection failed");
            return new RabbitQueueBoardDto
            {
                Enabled = true,
                Reachable = false,
                Host = host,
                Exchange = rabbit.Exchange,
                Detail = "Broker neodpovedá. Skontroluj Docker a port 5672.",
                Queues = ExpectedQueues.Select(q => Missing(q.Name, q.Role)).ToList(),
                QueueCount = ExpectedQueues.Length,
            };
        }
    }

    private async Task<List<RabbitQueueDto>?> ReadManagementAsync(
        RabbitMqOptions rabbit,
        CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient(HttpClientName);
        var vhost = Uri.EscapeDataString(string.IsNullOrWhiteSpace(rabbit.VirtualHost) ? "/" : rabbit.VirtualHost);
        var url = $"http://{rabbit.HostName}:{rabbit.ManagementPort}/api/queues/{vhost}";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        var token = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{rabbit.UserName}:{rabbit.Password}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", token);

        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogInformation(
                "RabbitMQ management API returned {Status}; falling back to AMQP inspect",
                (int)response.StatusCode);
            return null;
        }

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var rows = await JsonSerializer.DeserializeAsync<List<ManagementQueue>>(stream, JsonOptions, cancellationToken)
            ?? [];
        return rows
            .Where(r => !string.IsNullOrWhiteSpace(r.Name))
            .Select(r => new RabbitQueueDto
            {
                Name = r.Name!,
                Role = RoleOf(r.Name!),
                State = string.IsNullOrWhiteSpace(r.State) ? "unknown" : r.State!,
                Messages = r.Messages,
                Ready = r.MessagesReady,
                Unacked = r.MessagesUnacknowledged,
                Consumers = r.Consumers,
                Durable = r.Durable,
                Expected = ExpectedQueues.Any(q => q.Name == r.Name),
            })
            .OrderByDescending(q => q.Expected)
            .ThenBy(q => q.Name, StringComparer.Ordinal)
            .ToList();
    }

    private static async Task<List<RabbitQueueDto>> ReadPassiveAsync(
        RabbitMqOptions rabbit,
        CancellationToken cancellationToken)
    {
        var factory = new ConnectionFactory
        {
            HostName = rabbit.HostName,
            Port = rabbit.Port,
            UserName = rabbit.UserName,
            Password = rabbit.Password,
            VirtualHost = rabbit.VirtualHost,
            ClientProvidedName = "messaging-service-queue-inspect",
        };

        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        var queues = new List<RabbitQueueDto>();
        foreach (var expected in ExpectedQueues)
        {
            try
            {
                await using var channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);
                var declared = await channel.QueueDeclarePassiveAsync(expected.Name, cancellationToken);
                queues.Add(new RabbitQueueDto
                {
                    Name = expected.Name,
                    Role = expected.Role,
                    State = declared.ConsumerCount > 0 ? "running" : "idle",
                    Messages = (int)declared.MessageCount,
                    Ready = (int)declared.MessageCount,
                    Consumers = (int)declared.ConsumerCount,
                    Durable = true,
                    Expected = true,
                });
            }
            catch (Exception)
            {
                queues.Add(Missing(expected.Name, expected.Role));
            }
        }

        return queues;
    }

    private static List<RabbitQueueDto> MergeExpected(List<RabbitQueueDto> live)
    {
        var byName = live.ToDictionary(q => q.Name, StringComparer.Ordinal);
        foreach (var expected in ExpectedQueues)
        {
            if (!byName.ContainsKey(expected.Name))
            {
                live.Add(Missing(expected.Name, expected.Role));
            }
        }

        return live
            .OrderByDescending(q => q.Expected)
            .ThenBy(q => q.Name, StringComparer.Ordinal)
            .ToList();
    }

    private static RabbitQueueDto Missing(string name, string role) => new()
    {
        Name = name,
        Role = role,
        State = "missing",
        Expected = true,
    };

    private static string RoleOf(string name) =>
        ExpectedQueues.FirstOrDefault(q => q.Name == name).Role is { Length: > 0 } role
            ? role
            : "Ďalšia fronta na brokeri";

    private sealed class ManagementQueue
    {
        public string? Name { get; set; }
        public string? State { get; set; }
        public int Messages { get; set; }
        public int Consumers { get; set; }
        public bool Durable { get; set; }

        [System.Text.Json.Serialization.JsonPropertyName("messages_ready")]
        public int MessagesReady { get; set; }

        [System.Text.Json.Serialization.JsonPropertyName("messages_unacknowledged")]
        public int MessagesUnacknowledged { get; set; }
    }
}
