using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StackExchange.Redis;

namespace SpstKniznica.Common.Hosting;

public static class RateLimitingServiceCollectionExtensions
{
    public const string PublicReadPolicy = "public-read";
    public const string SensitiveWritePolicy = "sensitive-write";
    public const string DataExportPolicy = "data-export";
    public const string GatewayEdgePolicy = "gateway-edge";

    public static IServiceCollection AddSpstApiRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration,
        string serviceName)
    {
        if (string.IsNullOrWhiteSpace(serviceName))
        {
            throw new ArgumentException(
                "A service name is required so rate-limit keys are not shared across services.",
                nameof(serviceName));
        }

        var service = serviceName.Trim().Replace(':', '_');
        services.Configure<RateLimitingOptions>(configuration.GetSection(RateLimitingOptions.SectionName));
        var settings = configuration.GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()
            ?? new RateLimitingOptions();

        IConnectionMultiplexer? redis = null;
        if (settings.UseRedis)
        {
            var redisCs = settings.RedisConnectionString
                ?? configuration["Cache:ConnectionString"]
                ?? "localhost:6379";
            if (!redisCs.Contains("abortConnect", StringComparison.OrdinalIgnoreCase))
            {
                redisCs += ",abortConnect=false,connectTimeout=2000";
            }

            try
            {
                redis = ConnectionMultiplexer.Connect(redisCs);
                if (!redis.IsConnected && settings.RequireRedis && !settings.AllowMemoryFallback)
                {
                    redis.Dispose();
                    throw new InvalidOperationException(
                        "RateLimiting:UseRedis is true and RequireRedis is true, but Redis is not connected.");
                }

                if (redis.IsConnected)
                {
                    services.AddSingleton(redis);
                }
                else
                {
                    redis.Dispose();
                    redis = null;
                }
            }
            catch (Exception ex) when (settings.RequireRedis && !settings.AllowMemoryFallback)
            {
                throw new InvalidOperationException(
                    "RateLimiting requires Redis but connection failed. " +
                    "Set RateLimiting:AllowMemoryFallback=true to start with in-process limits, " +
                    "or RequireRedis=false for local fallback.",
                    ex);
            }
            catch
            {
                redis?.Dispose();
                redis = null;
            }
        }

        var redisRef = redis;
        var trustForwardedFor = settings.TrustForwardedFor;
        var knownProxies = RateLimitClientKey.ParseProxies(settings.KnownProxies);
        var failClosed = settings.FailClosedOnRedisLoss;

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, token) =>
            {
                var retryAfter = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var ra)
                    ? (int)Math.Ceiling(ra.TotalSeconds)
                    : Math.Max(settings.GlobalWindowSeconds, settings.SensitiveWriteWindowSeconds);

                context.HttpContext.Response.Headers.RetryAfter = retryAfter.ToString();
                context.HttpContext.Response.ContentType = "application/json";
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new
                    {
                        title = "Too Many Requests",
                        status = StatusCodes.Status429TooManyRequests,
                        detail = "Prekročený limit požiadaviek. Skús to o chvíľu znova.",
                        retryAfterSeconds = retryAfter,
                    },
                    cancellationToken: token);
            };

            if (settings.EnableGlobalLimiter)
            {
                options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
                {
                    if (RateLimitRules.SkipLimiter(httpContext.Request))
                    {
                        return RateLimitPartition.GetNoLimiter("exempt");
                    }

                    if (RateLimitRules.IsInternalPath(httpContext.Request.Path))
                    {
                        return CreatePartition(
                            redisRef,
                            Partition(RateLimitRules.InternalLane, service, httpContext, trustForwardedFor, knownProxies),
                            settings.InternalPermitLimit,
                            TimeSpan.FromSeconds(Math.Max(1, settings.InternalWindowSeconds)),
                            failClosed);
                    }

                    return CreatePartition(
                        redisRef,
                        Partition(RateLimitRules.GlobalLane, service, httpContext, trustForwardedFor, knownProxies),
                        settings.GlobalPermitLimit,
                        TimeSpan.FromSeconds(Math.Max(1, settings.GlobalWindowSeconds)),
                        failClosed);
                });
            }

            options.AddPolicy(PublicReadPolicy, httpContext =>
                EndpointPartition(
                    httpContext, settings, redisRef, service, trustForwardedFor, knownProxies, failClosed,
                    RateLimitRules.PublicReadLane,
                    settings.PublicReadPermitLimit,
                    settings.PublicReadWindowSeconds));

            options.AddPolicy(SensitiveWritePolicy, httpContext =>
                EndpointPartition(
                    httpContext, settings, redisRef, service, trustForwardedFor, knownProxies, failClosed,
                    RateLimitRules.SensitiveWriteLane,
                    settings.SensitiveWritePermitLimit,
                    settings.SensitiveWriteWindowSeconds));

            options.AddPolicy(DataExportPolicy, httpContext =>
                EndpointPartition(
                    httpContext, settings, redisRef, service, trustForwardedFor, knownProxies, failClosed,
                    RateLimitRules.DataExportLane,
                    settings.DataExportPermitLimit,
                    settings.DataExportWindowSeconds));

            options.AddPolicy(GatewayEdgePolicy, httpContext =>
            {
                var lane = RateLimitRules.EdgeLane(httpContext.Request.Method, httpContext.Request.Path);
                if (lane is null)
                {
                    return RateLimitPartition.GetNoLimiter("exempt");
                }

                var (limit, window) = lane switch
                {
                    RateLimitRules.DataExportLane => (settings.DataExportPermitLimit, settings.DataExportWindowSeconds),
                    RateLimitRules.SensitiveWriteLane => (settings.SensitiveWritePermitLimit, settings.SensitiveWriteWindowSeconds),
                    _ => (settings.PublicReadPermitLimit, settings.PublicReadWindowSeconds),
                };

                return EndpointPartition(
                    httpContext, settings, redisRef, service, trustForwardedFor, knownProxies, failClosed,
                    lane, limit, window);
            });
        });

        return services;
    }

    public static IServiceCollection AddSpstApiRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
        => services.AddSpstApiRateLimiting(configuration, "app");

    public static IServiceCollection AddSpstApiRateLimiting(this IServiceCollection services)
        => services.AddSpstApiRateLimiting(new ConfigurationBuilder().Build());

    /// <summary>
    /// Call after <c>UseRouting</c> and <c>UseAuthentication</c>.
    /// The partition key reads the selected endpoint and <c>HttpContext.User</c>.
    /// </summary>
    public static IApplicationBuilder UseSpstRateLimiting(this IApplicationBuilder app)
        => app.UseRateLimiter();

    private static RateLimitPartition<string> EndpointPartition(
        HttpContext httpContext,
        RateLimitingOptions settings,
        IConnectionMultiplexer? redis,
        string service,
        bool trustForwardedFor,
        IReadOnlySet<System.Net.IPAddress> knownProxies,
        bool failClosed,
        string lane,
        int permitLimit,
        int windowSeconds)
    {
        if (RateLimitRules.SkipLimiter(httpContext.Request))
        {
            return RateLimitPartition.GetNoLimiter("exempt");
        }

        // The global limiter already counts /api/internal once. Counting it again here
        // would halve the internal budget whenever both are enabled.
        if (RateLimitRules.IsInternalPath(httpContext.Request.Path))
        {
            if (settings.EnableGlobalLimiter)
            {
                return RateLimitPartition.GetNoLimiter("internal");
            }

            return CreatePartition(
                redis,
                Partition(RateLimitRules.InternalLane, service, httpContext, trustForwardedFor, knownProxies),
                settings.InternalPermitLimit,
                TimeSpan.FromSeconds(Math.Max(1, settings.InternalWindowSeconds)),
                failClosed);
        }

        return CreatePartition(
            redis,
            Partition(lane, service, httpContext, trustForwardedFor, knownProxies),
            permitLimit,
            TimeSpan.FromSeconds(Math.Max(1, windowSeconds)),
            failClosed);
    }

    private static string Partition(
        string lane,
        string service,
        HttpContext httpContext,
        bool trustForwardedFor,
        IReadOnlySet<System.Net.IPAddress> knownProxies)
        => RateLimitRules.PartitionKey(
            lane,
            service,
            RateLimitClientKey.Resolve(httpContext, trustForwardedFor, knownProxies));

    private static RateLimitPartition<string> CreatePartition(
        IConnectionMultiplexer? redis,
        string key,
        int permitLimit,
        TimeSpan window,
        bool failClosed)
    {
        if (redis is { IsConnected: true })
        {
            var mux = redis;
            var limit = permitLimit;
            var win = window;
            var closed = failClosed;
            return RateLimitPartition.Get(
                key,
                k => new RedisFixedWindowRateLimiter(mux, k, limit, win, closed));
        }

        return RateLimitPartition.GetFixedWindowLimiter(
            key,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = Math.Max(1, permitLimit),
                Window = window,
                QueueLimit = 0,
                AutoReplenishment = true,
            });
    }
}
