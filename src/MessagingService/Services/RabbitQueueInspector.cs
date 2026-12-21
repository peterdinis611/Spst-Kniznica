using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using MessagingService.DTOs;
using MessagingService.Options;
using Microsoft.Extensions.Options;
using RabbitMQ.Client;
using RabbitMQ.Client.Exceptions;

namespace MessagingService.Services;

public sealed class RabbitQueueInspector(
    IOptions<RabbitMqOptions> options,
    IHttpClientFactory httpClientFactory,
    ILogger<RabbitQueueInspector> logger)
{
    public const string HttpClientName = "rabbit-management";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private static readonly (string Name, string Role, string Kind)[] ExpectedQueues =
    [
        ("spst.library.messaging", "MessagingService · väzby kniha↔kategória", "work"),
        ("spst.library.book-copy-sync", "BookService · dostupnosť exemplárov", "work"),
        ("spst.library.book-catalog-sync", "BookService · katalóg, kategórie, autori", "work"),
        ("spst.library.messaging.dlq", "Dead-letter · MessagingService", "dead-letter"),
        ("spst.library.book-copy-sync.dlq", "Dead-letter · dostupnosť exemplárov", "dead-letter"),
        ("spst.library.book-catalog-sync.dlq", "Dead-letter · katalóg", "dead-letter")
    ];

    public async Task<RabbitQueueBoardDto> GetBoardAsync(CancellationToken cancellationToken)
    {
        var rabbit = options.Value;
        var host = $"{rabbit.HostName}:{rabbit.Port}";

        if (!rabbit.Enabled)
        {
            return DisabledBoard(rabbit, host, "RabbitMQ je vypnutý.");
        }

        try
        {
            var queues = await ReadManagementAsync(rabbit, cancellationToken)
                         ?? await ReadPassiveAsync(rabbit, cancellationToken);
            var merged = MergeExpected(queues);
            var running = merged.Count(queue => queue.Kind == "work" && IsRunning(queue));
            return new RabbitQueueBoardDto
            {
                Enabled = true,
                Reachable = true,
                Host = host,
                Exchange = rabbit.Exchange,
                Detail = running == 0
                    ? "Broker odpovedá, konzumenti ešte nebežia."
                    : null,
                RunningCount = running,
                QueueCount = merged.Count(queue => queue.Kind == "work"),
                Queues = merged
            };
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "RabbitMQ queue inspection failed");
            return UnreachableBoard(rabbit, host, "Broker neodpovedá.");
        }
    }

    private async Task<List<RabbitQueueDto>?> ReadManagementAsync(
        RabbitMqOptions rabbit,
        CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient(HttpClientName);
        var vhost = Uri.EscapeDataString(rabbit.VirtualHost);
        var url = $"http://{rabbit.HostName}:{rabbit.ManagementPort}/api/queues/{vhost}";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        var token = Convert.ToBase64String(
            Encoding.UTF8.GetBytes($"{rabbit.UserName}:{rabbit.Password}"));
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", token);

        try
        {
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug(
                    "RabbitMQ management API returned {Status}",
                    (int)response.StatusCode);
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            var payload = await JsonSerializer.DeserializeAsync<List<ManagementQueue>>(
                stream,
                JsonOptions,
                cancellationToken);
            if (payload is null)
            {
                return null;
            }

            return payload
                .Where(item => !string.IsNullOrWhiteSpace(item.Name))
                .Select(ToDto)
                .ToList();
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            logger.LogDebug(ex, "RabbitMQ management API unavailable; falling back to AMQP");
            return null;
        }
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
            ClientProvidedName = "messaging-queue-inspector",
            RequestedConnectionTimeout = TimeSpan.FromSeconds(3)
        };

        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        var found = new List<RabbitQueueDto>();

        foreach (var expected in ExpectedQueues)
        {
            IChannel? channel = null;
            try
            {
                channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);
                var declared = await channel.QueueDeclarePassiveAsync(
                    expected.Name,
                    cancellationToken);
                found.Add(new RabbitQueueDto
                {
                    Name = expected.Name,
                    Role = expected.Role,
                    State = declared.ConsumerCount > 0 ? "running" : "idle",
                    Messages = declared.MessageCount,
                    Ready = declared.MessageCount,
                    Unacked = 0,
                    Consumers = declared.ConsumerCount,
                    Durable = true,
                    Expected = true,
                    Kind = expected.Kind
                });
            }
            catch (OperationInterruptedException)
            {
                found.Add(Missing(expected.Name, expected.Role, expected.Kind));
            }
            finally
            {
                if (channel is not null)
                {
                    await channel.DisposeAsync();
                }
            }
        }

        return found;
    }

    private static List<RabbitQueueDto> MergeExpected(IReadOnlyList<RabbitQueueDto> discovered)
    {
        var byName = discovered.ToDictionary(queue => queue.Name, StringComparer.Ordinal);
        var merged = new List<RabbitQueueDto>();

        foreach (var expected in ExpectedQueues)
        {
            if (byName.TryGetValue(expected.Name, out var existing))
            {
                merged.Add(existing with { Role = expected.Role, Expected = true, Kind = expected.Kind });
                byName.Remove(expected.Name);
            }
            else
            {
                merged.Add(Missing(expected.Name, expected.Role, expected.Kind));
            }
        }

        foreach (var extra in byName.Values.OrderBy(queue => queue.Name, StringComparer.Ordinal))
        {
            merged.Add(extra with
            {
                Expected = false,
                Role = extra.Role.Length == 0 ? "Ďalšia fronta" : extra.Role,
                Kind = extra.Name.EndsWith(".dlq", StringComparison.Ordinal) ? "dead-letter" : "work"
            });
        }

        return merged;
    }

    private RabbitQueueBoardDto DisabledBoard(RabbitMqOptions rabbit, string host, string detail) =>
        new()
        {
            Enabled = false,
            Reachable = false,
            Host = host,
            Exchange = rabbit.Exchange,
            Detail = detail,
            RunningCount = 0,
            QueueCount = ExpectedQueues.Count(item => item.Kind == "work"),
            Queues = ExpectedQueues.Select(item => Missing(item.Name, item.Role, item.Kind)).ToList()
        };

    private RabbitQueueBoardDto UnreachableBoard(RabbitMqOptions rabbit, string host, string detail) =>
        new()
        {
            Enabled = true,
            Reachable = false,
            Host = host,
            Exchange = rabbit.Exchange,
            Detail = detail,
            RunningCount = 0,
            QueueCount = ExpectedQueues.Count(item => item.Kind == "work"),
            Queues = ExpectedQueues.Select(item => Missing(item.Name, item.Role, item.Kind)).ToList()
        };

    private static RabbitQueueDto ToDto(ManagementQueue item)
    {
        var consumers = (uint)Math.Max(0, item.Consumers);
        var state = string.IsNullOrWhiteSpace(item.State)
            ? (consumers > 0 ? "running" : "idle")
            : item.State;
        return new RabbitQueueDto
        {
            Name = item.Name,
            Role = string.Empty,
            State = state,
            Messages = (uint)Math.Max(0, item.Messages),
            Ready = (uint)Math.Max(0, item.MessagesReady),
            Unacked = (uint)Math.Max(0, item.MessagesUnacknowledged),
            Consumers = consumers,
            Durable = item.Durable,
            Expected = false
        };
    }

    private static RabbitQueueDto Missing(string name, string role, string kind) =>
        new()
        {
            Name = name,
            Role = role,
            State = "missing",
            Durable = true,
            Expected = true,
            Kind = kind
        };

    private static bool IsRunning(RabbitQueueDto queue) =>
        queue.Consumers > 0 || string.Equals(queue.State, "running", StringComparison.OrdinalIgnoreCase);

    private sealed class ManagementQueue
    {
        public string Name { get; set; } = string.Empty;
        public string? State { get; set; }
        public int Messages { get; set; }
        [JsonPropertyName("messages_ready")]
        public int MessagesReady { get; set; }
        [JsonPropertyName("messages_unacknowledged")]
        public int MessagesUnacknowledged { get; set; }
        public int Consumers { get; set; }
        public bool Durable { get; set; }
    }
}
